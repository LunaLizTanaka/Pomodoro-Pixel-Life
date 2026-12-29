use crate::dbpf::{self, Package, Resource};
use crate::glb;
use crate::rcol::{self, Mesh};
use crate::texture::{self, Image};
use std::collections::HashMap;

const MAX_INPUT_BYTES: usize = 50 * 1024 * 1024;

fn best_models(package: &Package) -> Vec<Mesh> {
    let mut best: HashMap<u64, (usize, Vec<Mesh>)> = HashMap::new();

    for resource in &package.resources {
        if resource.kind != dbpf::TYPE_MODL && resource.kind != dbpf::TYPE_MLOD {
            continue;
        }
        let meshes = rcol::extract(&resource.data);
        if meshes.is_empty() {
            continue;
        }
        let score: usize = meshes.iter().map(|mesh| mesh.vertices.positions.len()).sum();
        match best.get(&resource.instance) {
            Some((previous, _)) if *previous >= score => {}
            _ => {
                best.insert(resource.instance, (score, meshes));
            }
        }
    }

    let mut models: Vec<(usize, Vec<Mesh>)> = best.into_values().collect();
    models.sort_by_key(|(score, _)| std::cmp::Reverse(*score));
    models.into_iter().flat_map(|(_, meshes)| meshes).collect()
}

fn decoded_images(package: &Package) -> HashMap<u64, Image> {
    let mut images = HashMap::new();
    for resource in package.textures() {
        if resource.kind != dbpf::TYPE_IMG {
            continue;
        }
        if let Ok(image) = texture::decode(&resource.data) {
            images.insert(resource.instance, image);
        }
    }
    images
}

fn choose_fallback_texture(images: &HashMap<u64, Image>) -> Option<u64> {
    images
        .iter()
        .filter(|(_, image)| !texture::is_normal_map(image))
        .max_by_key(|(_, image)| image.width as u64 * image.height as u64)
        .map(|(id, _)| *id)
}

fn add_resource_counts(package: &Package) -> (usize, usize, usize) {
    let mut modl = 0;
    let mut mlod = 0;
    let mut img = 0;
    for resource in &package.resources {
        match resource.kind {
            dbpf::TYPE_MODL => modl += 1,
            dbpf::TYPE_MLOD => mlod += 1,
            dbpf::TYPE_IMG => img += 1,
            _ => {}
        }
    }
    (modl, mlod, img)
}

pub fn inspect(input: &[u8]) -> Result<String, String> {
    if input.len() > MAX_INPUT_BYTES {
        return Err("package_too_large".into());
    }
    let package = dbpf::read(input)?;
    let (modl, mlod, img) = add_resource_counts(&package);
    let meshes = best_models(&package);
    let triangles: usize = meshes.iter().map(|mesh| mesh.indices.len() / 3).sum();
    let report = serde_json::json!({
        "game": package.game(),
        "resources": package.resources.len(),
        "modl": modl,
        "mlod": mlod,
        "img": img,
        "meshes": meshes.len(),
        "triangles": triangles
    });
    serde_json::to_string(&report).map_err(|error| error.to_string())
}

pub fn convert(input: &[u8]) -> Result<Vec<u8>, String> {
    if input.len() > MAX_INPUT_BYTES {
        return Err("package_too_large".into());
    }
    let package = dbpf::read(input)?;
    if package.sims2 || package.refpack_seen {
        return Err("unsupported_game_version".into());
    }

    let meshes = best_models(&package);
    if meshes.is_empty() {
        return Err("no_mesh".into());
    }
    let images = decoded_images(&package);
    let fallback = choose_fallback_texture(&images);

    let mut builder = glb::Builder::new();
    let mut materials: HashMap<(Option<u64>, Option<u64>), usize> = HashMap::new();

    for mesh in &meshes {
        let diffuse = mesh
            .palette
            .iter()
            .find(|id| images.contains_key(id))
            .copied()
            .or(fallback);
        let normal = mesh
            .normal
            .filter(|id| images.contains_key(id))
            .filter(|_| !mesh.tangents.is_empty() || !mesh.vertices.tangents.is_empty());

        let key = (diffuse, normal);
        let material = match materials.get(&key) {
            Some(index) => *index,
            None => {
                let base = diffuse.and_then(|id| {
                    let image = images.get(&id)?;
                    let png = texture::to_png(image, texture::is_cutout(image)).ok()?;
                    Some((builder.add_texture(&format!("d{id:016X}"), &png), texture::is_cutout(image)))
                });
                let normal_index = normal.and_then(|id| {
                    let image = images.get(&id)?;
                    if !texture::is_normal_map(image) {
                        return None;
                    }
                    let converted = texture::normal_map_to_rgb(image);
                    let png = texture::to_png(&converted, false).ok()?;
                    Some(builder.add_texture(&format!("n{id:016X}"), &png))
                });
                let name = diffuse.map(|id| format!("mat_{id:016X}")).unwrap_or_else(|| "mat_default".into());
                let index = builder.add_material(
                    &name,
                    base.map(|(texture_index, _)| texture_index),
                    normal_index,
                    base.map(|(_, cutout)| cutout).unwrap_or(false),
                );
                materials.insert(key, index);
                index
            }
        };

        builder.add_mesh(
            &mesh.name,
            &mesh.vertices.positions,
            &mesh.vertices.normals,
            &mesh.vertices.uvs,
            &mesh.vertices.tangents,
            &mesh.tangent_w,
            &mesh.indices,
            Some(material),
        );
    }

    let output = builder.finish("Pomodoro Pixel Life · sims-package2glb");
    if output.len() > 180 * 1024 * 1024 {
        return Err("converted_model_too_large".into());
    }
    Ok(output)
}

#[allow(dead_code)]
fn _resource_type_guard(_resource: &Resource) {}
