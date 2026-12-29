use crate::dbpf::{self, Package};
use crate::glb;
use crate::rcol::{self, Mesh, ResourceKey};
use crate::texture::{self, Image};
use std::collections::{HashMap, HashSet};

const MAX_INPUT_BYTES: usize = 50 * 1024 * 1024;
const MAX_DECODED_TEXTURE_PIXELS: u64 = 12 * 1024 * 1024;
const MAX_DECODED_TEXTURES: usize = 24;
const MAX_RECOLOUR_REFERENCES_PER_MESH: usize = 4;

fn model_meshes_for_resource(package: &Package, resource: &dbpf::Resource) -> Vec<Mesh> {
    let mut meshes = rcol::extract(&resource.data);

    // Some TS4 MODL descriptors reference their visible LOD through delayed
    // RCOL TGI entries. Those MLOD resources live as separate DBPF resources,
    // not as chunks inside the MODL. Resolve the full TGI and read only the
    // high/first available non-shadow LOD selected by the descriptor.
    for target in rcol::external_lod_resource_keys(&resource.data) {
        if target.type_id != dbpf::TYPE_MLOD {
            continue;
        }
        let Some(lod_resource) = package.resources.iter().find(|candidate|
            candidate.kind == target.type_id &&
            candidate.group == target.group &&
            candidate.instance == target.instance
        ) else {
            continue;
        };
        meshes.extend(rcol::extract(&lod_resource.data));
    }

    meshes
}

fn best_model_groups(package: &Package) -> Vec<(ResourceKey, Vec<Mesh>)> {
    let mut models: HashMap<ResourceKey, Vec<Mesh>> = HashMap::new();
    let object_models = crate::metadata::model_resource_keys(package);

    if !object_models.is_empty() {
        // Catalog objects name their model descriptor in OBJD.Model. Geometry
        // may be embedded in that RCOL or referenced as delayed MLOD DBPF keys.
        for descriptor in package.resources.iter().filter(|resource| {
            resource.kind == dbpf::TYPE_MODL &&
            object_models.contains(&ResourceKey {
                instance: resource.instance,
                type_id: resource.kind,
                group: resource.group,
            })
        }) {
            let key = ResourceKey {
                instance: descriptor.instance,
                type_id: descriptor.kind,
                group: descriptor.group,
            };
            let meshes = model_meshes_for_resource(package, descriptor);
            if !meshes.is_empty() {
                models.insert(key, meshes);
            }
        }
    } else {
        // Fallback for non-catalog/legacy resources with no readable OBJD link.
        for resource in &package.resources {
            if resource.kind != dbpf::TYPE_MODL && resource.kind != dbpf::TYPE_MLOD {
                continue;
            }
            let key = ResourceKey {
                instance: resource.instance,
                type_id: resource.kind,
                group: resource.group,
            };
            let meshes = model_meshes_for_resource(package, resource);
            if !meshes.is_empty() {
                models.insert(key, meshes);
            }
        }
    }

    let mut models: Vec<(ResourceKey, Vec<Mesh>)> = models.into_iter().collect();
    models.sort_by_key(|(key, _)| (key.type_id, key.group, key.instance));
    models
}

fn best_models(package: &Package) -> Vec<Mesh> {
    best_model_groups(package)
        .into_iter()
        .flat_map(|(_, meshes)| meshes)
        .collect()
}

fn add_decoded_texture(
    images: &mut HashMap<ResourceKey, Image>,
    total_pixels: &mut u64,
    id: ResourceKey,
    data: &[u8],
) {
    if images.contains_key(&id) || images.len() >= MAX_DECODED_TEXTURES {
        return;
    }
    let Ok(image) = texture::decode(data) else {
        return;
    };
    let pixels = (image.width as u64) * (image.height as u64);
    if total_pixels.saturating_add(pixels) > MAX_DECODED_TEXTURE_PIXELS {
        return;
    }
    *total_pixels += pixels;
    images.insert(id, image);
}

fn decoded_images(package: &Package, meshes: &[Mesh]) -> HashMap<ResourceKey, Image> {
    let mut requested = Vec::new();
    let mut seen = HashSet::new();

    // Prefer the textures actually referenced by selected meshes. Keep only a
    // few recolours per mesh instead of decoding every IMG in the package.
    for mesh in meshes {
        for id in mesh.palette.iter().take(MAX_RECOLOUR_REFERENCES_PER_MESH) {
            if seen.insert(*id) {
                requested.push(*id);
            }
            if requested.len() >= MAX_DECODED_TEXTURES {
                break;
            }
        }
        if let Some(id) = mesh.normal {
            if seen.insert(id) && requested.len() < MAX_DECODED_TEXTURES {
                requested.push(id);
            }
        }
        if requested.len() >= MAX_DECODED_TEXTURES {
            break;
        }
    }

    let mut images = HashMap::new();
    let mut total_pixels = 0u64;

    for id in requested {
        if let Some(resource) = package.resources.iter().find(|resource| {
            resource.kind == id.type_id
                && resource.group == id.group
                && resource.instance == id.instance
                && resource.kind == dbpf::TYPE_IMG
        }) {
            add_decoded_texture(&mut images, &mut total_pixels, id, &resource.data);
        }
        if images.len() >= MAX_DECODED_TEXTURES
            || total_pixels >= MAX_DECODED_TEXTURE_PIXELS
        {
            break;
        }
    }

    // Some packages omit in-package material references. In that case, offer
    // a bounded fallback set so an available diffuse can still be selected.
    if images.is_empty() {
        for resource in package.resources.iter().filter(|resource| resource.kind == dbpf::TYPE_IMG) {
            add_decoded_texture(
                &mut images,
                &mut total_pixels,
                ResourceKey { instance: resource.instance, type_id: resource.kind, group: resource.group },
                &resource.data,
            );
            if images.len() >= MAX_DECODED_TEXTURES
                || total_pixels >= MAX_DECODED_TEXTURE_PIXELS
            {
                break;
            }
        }
    }

    images
}

fn choose_fallback_texture(images: &HashMap<ResourceKey, Image>) -> Option<ResourceKey> {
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

pub fn convert_assets_with_metadata(input: &[u8]) -> Result<Vec<(String, Vec<u8>, serde_json::Value)>, String> {
    // Parse DBPF once: model selection and the Build/Buy manifest share the
    // same resource graph and decompressed resource payloads.
    if input.len() > MAX_INPUT_BYTES {
        return Err("package_too_large".into());
    }
    let package = dbpf::read(input)?;
    let assets = convert_package(&package)?;
    let manifest = crate::metadata::extract(&package);
    Ok(assets.into_iter().map(|(name, glb)| (name, glb, manifest.clone())).collect())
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

fn convert_model_group(
    meshes: &[Mesh],
    images: &HashMap<ResourceKey, Image>,
    model_name: &str,
) -> Result<Vec<u8>, String> {
    if meshes.is_empty() {
        return Err("no_mesh".into());
    }
    let fallback = choose_fallback_texture(images);
    let mut builder = glb::Builder::new();
    let mut materials: HashMap<(Option<ResourceKey>, Option<ResourceKey>), usize> = HashMap::new();

    for mesh in meshes {
        let diffuse = mesh
            .palette
            .iter()
            .find(|id| images.contains_key(id))
            .copied()
            .or(fallback);
        let normal = mesh
            .normal
            .filter(|id| images.contains_key(id))
            .filter(|_| !mesh.tangent_w.is_empty());

        let key = (diffuse, normal);
        let material = match materials.get(&key) {
            Some(index) => *index,
            None => {
                let base = diffuse.and_then(|id| {
                    let image = images.get(&id)?;
                    let png = texture::to_png(image, texture::is_cutout(image)).ok()?;
                    Some((builder.add_texture(&format!("d{:08X}_{:08X}_{:016X}", id.type_id, id.group, id.instance), &png), texture::is_cutout(image)))
                });
                let normal_index = normal.and_then(|id| {
                    let image = images.get(&id)?;
                    if !texture::is_normal_map(image) {
                        return None;
                    }
                    let converted = texture::normal_map_to_rgb(image);
                    let png = texture::to_png(&converted, false).ok()?;
                    Some(builder.add_texture(&format!("n{:08X}_{:08X}_{:016X}", id.type_id, id.group, id.instance), &png))
                });
                let name = diffuse
                    .map(|id| format!("mat_{:08X}_{:08X}_{:016X}", id.type_id, id.group, id.instance))
                    .unwrap_or_else(|| "mat_default".into());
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

    let output = builder.finish(model_name);
    if output.len() > 180 * 1024 * 1024 {
        return Err("converted_model_too_large".into());
    }
    Ok(output)
}

/// Converts each distinct model instance linked by an OBJD into its own GLB.
/// Meshes belonging to the same model remain together; separate model instances
/// are never flattened into a single mixed asset.
fn convert_package(package: &Package) -> Result<Vec<(String, Vec<u8>)>, String> {
    if package.sims2 || package.refpack_seen {
        return Err("unsupported_game_version".into());
    }

    let groups = best_model_groups(package);
    if groups.is_empty() {
        return Err("no_mesh".into());
    }

    let mut outputs = Vec::with_capacity(groups.len());
    for (instance, meshes) in groups {
        let images = decoded_images(package, &meshes);
        let name = format!("model_{:08X}_{:08X}_{:016X}", instance.type_id, instance.group, instance.instance);
        let glb = convert_model_group(&meshes, &images, &name)?;
        outputs.push((name, glb));
    }
    Ok(outputs)
}

pub fn convert_assets(input: &[u8]) -> Result<Vec<(String, Vec<u8>)>, String> {
    if input.len() > MAX_INPUT_BYTES {
        return Err("package_too_large".into());
    }
    let package = dbpf::read(input)?;
    convert_package(&package)
}

/// Backwards-compatible single-GLB helper for Rust-side callers.
pub fn convert(input: &[u8]) -> Result<Vec<u8>, String> {
    let mut assets = convert_assets(input)?;
    if assets.len() == 1 {
        return Ok(assets.remove(0).1);
    }
    Err("multiple_models_use_convert_assets".into())
}


#[cfg(test)]
mod corpus_tests {
    use super::*;
    use serde_json::Value;

    fn sample_packages() -> Vec<&'static str> {
        vec![
            "LUCK.[Jul-101]Cute Star Pillow1.package",
            "LUCK.[Jul-104]Cute Kitty Single Bed.package",
            "LUCK.[Jul-107]Cute Kitty Cabinet.package",
            "LUCK.[Jul-110]Cabinet with door curtain.package",
            "LUCK.[Jul-111]Bedside table with bow tie.package",
            "LUCK.[Jul-112]Cute wall lamp.package",
            "LUCK.[Jul-113]Circular photo frame.package",
            "LUCK.[Jul-114]Hanging cloth on the wall.package",
            "LUCK.[OCT-101]door.package",
            "TERRY_cosmetics shelf_simri.package",
            "TERRY_towel basket_simri.package",
        ]
    }

    fn assert_valid_glb(bytes: &[u8], name: &str) {
        assert!(bytes.len() >= 20, "{name}: GLB too short");
        assert_eq!(&bytes[0..4], b"glTF", "{name}: invalid GLB magic");
        assert_eq!(u32::from_le_bytes(bytes[4..8].try_into().unwrap()), 2, "{name}: expected glTF 2");
        assert_eq!(
            u32::from_le_bytes(bytes[8..12].try_into().unwrap()) as usize,
            bytes.len(),
            "{name}: GLB length does not match its header"
        );
        let json_len = u32::from_le_bytes(bytes[12..16].try_into().unwrap()) as usize;
        let json_type = u32::from_le_bytes(bytes[16..20].try_into().unwrap());
        assert_eq!(json_type, 0x4E4F534A, "{name}: first GLB chunk must be JSON");
        assert!(20 + json_len <= bytes.len(), "{name}: JSON chunk outside GLB");
        let json_bytes = &bytes[20..20 + json_len];
        let document: Value = serde_json::from_slice(json_bytes).expect("valid glTF JSON");
        assert!(
            document["meshes"].as_array().is_some_and(|meshes| !meshes.is_empty()),
            "{name}: generated GLB has no meshes"
        );
        assert!(
            document["nodes"].as_array().is_some_and(|nodes| !nodes.is_empty()),
            "{name}: generated GLB has no nodes"
        );
        assert!(
            document["scenes"].as_array().is_some_and(|scenes| !scenes.is_empty()),
            "{name}: generated GLB has no scene"
        );
        let meshes = document["meshes"].as_array().expect("mesh array");
        let accessors = document["accessors"].as_array().expect("accessor array");
        let mut primitive_count = 0usize;
        let mut total_triangles = 0usize;
        let mut model_extent = 0.0f64;
        for mesh in meshes {
            let primitives = mesh["primitives"].as_array().expect("mesh primitive array");
            assert!(!primitives.is_empty(), "{name}: a mesh has no primitives");
            for primitive in primitives {
                primitive_count += 1;
                let position_index = primitive["attributes"]["POSITION"]
                    .as_u64().expect("POSITION accessor") as usize;
                let position = accessors.get(position_index).expect("POSITION accessor exists");
                let count = position["count"].as_u64().expect("POSITION count") as usize;
                assert!(count >= 3, "{name}: POSITION accessor has fewer than three vertices");
                let min = position["min"].as_array().expect("POSITION min bounds");
                let max = position["max"].as_array().expect("POSITION max bounds");
                assert_eq!(min.len(), 3, "{name}: POSITION min must be VEC3");
                assert_eq!(max.len(), 3, "{name}: POSITION max must be VEC3");
                let mut primitive_extent = 0.0f64;
                for axis in 0..3 {
                    let lo = min[axis].as_f64().expect("finite POSITION min");
                    let hi = max[axis].as_f64().expect("finite POSITION max");
                    assert!(lo.is_finite() && hi.is_finite() && hi >= lo,
                        "{name}: invalid POSITION bounds");
                    primitive_extent = primitive_extent.max(hi - lo);
                }
                assert!(primitive_extent > 1e-5, "{name}: primitive has degenerate spatial bounds");
                model_extent = model_extent.max(primitive_extent);

                let index_index = primitive["indices"].as_u64().expect("indices accessor") as usize;
                let indices = accessors.get(index_index).expect("indices accessor exists");
                let index_count = indices["count"].as_u64().expect("index count") as usize;
                assert!(index_count >= 3 && index_count % 3 == 0,
                    "{name}: primitive indices are not a non-empty triangle list");
                total_triangles += index_count / 3;
            }
        }
        assert!(primitive_count > 0, "{name}: no usable mesh primitives");
        assert!(total_triangles > 0, "{name}: no triangles in converted model");
        assert!(model_extent > 1e-5, "{name}: all model bounds are degenerate");
    }

    #[test]
    fn converts_all_checked_in_sims4_cc_packages_to_structurally_valid_glb() {
        let root = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../public/assets/furniture/custom-cc");
        for package_name in sample_packages() {
            let bytes = std::fs::read(root.join(package_name))
                .unwrap_or_else(|error| panic!("{package_name}: {error}"));
            let assets = convert_assets(&bytes)
                .unwrap_or_else(|error| panic!("{package_name}: conversion failed: {error}"));
            assert!(!assets.is_empty(), "{package_name}: no GLB assets were emitted");
            for (asset_name, glb) in assets {
                assert_valid_glb(&glb, &format!("{package_name} / {asset_name}"));
            }
        }
    }
}
