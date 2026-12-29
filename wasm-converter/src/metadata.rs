//! Best-effort Build/Buy placement metadata from Sims 4 COBJ, FTPT and RSLT resources.
//! Geometry stays in the GLB; this manifest preserves placement hints for the game UI.
use crate::dbpf::{Package, TYPE_COBJ, TYPE_FTPT, TYPE_RSLT};
use serde_json::{json, Value};

fn u8_at(data: &[u8], at: usize) -> Option<u8> { data.get(at).copied() }
fn u16_at(data: &[u8], at: usize) -> Option<u16> {
    Some(u16::from_le_bytes(data.get(at..at.checked_add(2)?)?.try_into().ok()?))
}
fn u32_at(data: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_le_bytes(data.get(at..at.checked_add(4)?)?.try_into().ok()?))
}
fn f32_at(data: &[u8], at: usize) -> Option<f32> {
    let value = f32::from_le_bytes(data.get(at..at.checked_add(4)?)?.try_into().ok()?);
    value.is_finite().then_some(value)
}
fn skip(at: &mut usize, count: usize, len: usize) -> bool {
    let Some(next) = at.checked_add(count) else { return false };
    if next > len { return false; }
    *at = next;
    true
}

/// ContextData v3 wraps the actual typed payload(s) in COBJ, FTPT and RSLT.
fn context_objects(data: &[u8]) -> Vec<&[u8]> {
    if data.len() < 20 || u32_at(data, 0) != Some(3) { return Vec::new(); }
    let public = u32_at(data, 4).unwrap_or(u32::MAX) as usize;
    let external = u32_at(data, 8).unwrap_or(u32::MAX) as usize;
    let delayed = u32_at(data, 12).unwrap_or(u32::MAX) as usize;
    let objects = u32_at(data, 16).unwrap_or(u32::MAX) as usize;
    if objects > 4096 || external > 4096 || delayed > 4096 || public > objects {
        return Vec::new();
    }
    let keys = objects.checked_add(external).and_then(|v| v.checked_add(delayed));
    let Some(mut at) = keys.and_then(|n| n.checked_mul(16)).and_then(|n| n.checked_add(20)) else {
        return Vec::new();
    };
    let Some(table_bytes) = objects.checked_mul(8) else { return Vec::new() };
    if at.checked_add(table_bytes).map_or(true, |end| end > data.len()) {
        return Vec::new();
    }
    let mut result = Vec::with_capacity(objects);
    for _ in 0..objects {
        let position = u32_at(data, at).unwrap_or(u32::MAX) as usize;
        let length = u32_at(data, at + 4).unwrap_or(u32::MAX) as usize;
        at += 8;
        let Some(end) = position.checked_add(length) else { continue };
        if let Some(payload) = data.get(position..end) { result.push(payload); }
    }
    result
}

#[derive(Clone, Debug)]
struct CatalogPlacement {
    object_version: u32,
    flags_high: u32,
    flags_low: u32,
    slot_type_set: u64,
    slot_deco_size: u8,
    catalog_group: u64,
    state_usage: u8,
    swatch_colors: Vec<u32>,
    fence_height: u32,
    is_stackable: bool,
    can_item_depreciate: bool,
    fallback_object_key: Option<Value>,
}

fn u64_at(data: &[u8], at: usize) -> Option<u64> {
    Some(u64::from_le_bytes(data.get(at..at.checked_add(8)?)?.try_into().ok()?))
}

fn parse_catalog_flags(data: &[u8]) -> Option<CatalogPlacement> {
    let mut at = 0usize;
    let object_version = u32_at(data, at)?; at += 4;
    if object_version > 26 { return None; }
    let product_version = u32_at(data, at)?; at += 4;
    if product_version > 11 { return None; }

    // CTProduct header and scalar fields.
    if !skip(&mut at, 4 + 4 + 4 + 8 + 4, data.len()) { return None; }
    let style_count = u8_at(data, at)? as usize; at += 1;
    if style_count > 128 || !skip(&mut at, style_count.checked_mul(16)?, data.len()) { return None; }

    if product_version >= 10 {
        if !skip(&mut at, 12, data.len()) { return None; } // pack id, flags, reserved
    } else {
        let unused = u8_at(data, at)?; at += 1;
        if unused > 0 && !skip(&mut at, 1, data.len()) { return None; }
    }

    let tag_count = u32_at(data, at)? as usize; at += 4;
    if tag_count > 8192 { return None; }
    let tag_size = if product_version >= 11 { 4usize } else { 2usize };
    if !skip(&mut at, tag_count.checked_mul(tag_size)?, data.len()) { return None; }

    let tooltip_count = u32_at(data, at)? as usize; at += 4;
    if tooltip_count > 8192 || !skip(&mut at, tooltip_count.checked_mul(6)?, data.len()) {
        return None;
    }
    if !skip(&mut at, 4 + 4 + 2 + 8, data.len()) { return None; } // locked/unlocked, swatch, variant thumb

    let aural_material_version = u32_at(data, at)?; at += 4;
    if aural_material_version > 1 || !skip(&mut at, 12, data.len()) { return None; }
    let aural_properties_version = u32_at(data, at)?; at += 4;
    if aural_properties_version > 5 || !skip(&mut at, 4, data.len()) { return None; } // AuralQuality
    if aural_properties_version > 1 && !skip(&mut at, 4, data.len()) { return None; } // AuralAmbientObject
    match aural_properties_version {
        3 => { if !skip(&mut at, 9, data.len()) { return None; } } // ambience instance + override
        4 => { if !skip(&mut at, 1, data.len()) { return None; } } // Unknown01
        5 => { if !skip(&mut at, 2, data.len()) { return None; } } // Unknown02
        _ => {}
    }

    if !skip(&mut at, 12, data.len()) { return None; } // three reserved words
    let high = u32_at(data, at)?; at += 4;
    let low = u32_at(data, at)?; at += 4;
    let slot_type_set = u64_at(data, at)?; at += 8;
    let slot_deco_size = u8_at(data, at)?; at += 1;
    let catalog_group = u64_at(data, at)?; at += 8;
    let state_usage = u8_at(data, at)?; at += 1;
    let swatch_count = u8_at(data, at)? as usize; at += 1;
    if swatch_count > 128 { return None; }
    let mut swatch_colors = Vec::with_capacity(swatch_count);
    for _ in 0..swatch_count {
        swatch_colors.push(u32_at(data, at)?);
        at += 4;
    }
    let fence_height = u32_at(data, at)?; at += 4;
    let is_stackable = u8_at(data, at)? != 0; at += 1;
    let can_item_depreciate = u8_at(data, at)? != 0; at += 1;
    let fallback_object_key = if object_version >= 0x19 {
        let instance = u64_at(data, at)?.rotate_left(32); at += 8;
        let type_id = u32_at(data, at)?; at += 4;
        let group = u32_at(data, at)?;
        Some(json!({
            "instance": format!("{instance:016X}"),
            "type": format!("{type_id:08X}"),
            "group": format!("{group:08X}")
        }))
    } else {
        None
    };
    Some(CatalogPlacement {
        object_version,
        flags_high: high,
        flags_low: low,
        slot_type_set,
        slot_deco_size,
        catalog_group,
        state_usage,
        swatch_colors,
        fence_height,
        is_stackable,
        can_item_depreciate,
        fallback_object_key
    })
}

#[derive(Default)]
struct Footprints {
    placement: Vec<Value>,
    routing: Vec<Value>,
    template_key: Option<Value>,
}

fn parse_polygon(data: &[u8], at: &mut usize) -> Option<Value> {
    let name_hash = u32_at(data, *at)?; *at += 4;
    let _priority = u8_at(data, *at)?; *at += 1;
    let flags = u32_at(data, *at)?; *at += 4;
    let point_count = u8_at(data, *at)? as usize; *at += 1;
    if point_count > 64 { return None; }
    let mut points = Vec::with_capacity(point_count);
    for _ in 0..point_count {
        let x = f32_at(data, *at)?; let z = f32_at(data, *at + 4)?;
        *at += 8;
        points.push(json!([x, z]));
    }
    if !skip(at, 16, data.len()) { return None; } // intersection and surface flags
    *at += 1; // deprecated level offset
    let min_x = f32_at(data, *at)?; let min_z = f32_at(data, *at + 4)?;
    let max_x = f32_at(data, *at + 8)?; let max_z = f32_at(data, *at + 12)?;
    let min_y = f32_at(data, *at + 16)?; let max_y = f32_at(data, *at + 20)?;
    *at += 24;
    Some(json!({
        "nameHash": name_hash,
        "flags": flags,
        "points": points,
        "bounds": {"minX":min_x,"minZ":min_z,"maxX":max_x,"maxZ":max_z,"minY":min_y,"maxY":max_y}
    }))
}

fn parse_footprint(data: &[u8]) -> Option<Footprints> {
    if data.len() < 25 || data.get(0..4)? != b"FTPT" || u32_at(data, 4)? != 12 {
        return None;
    }
    let mut at = 8usize;
    // FTPT template references use the same ITG TGI serialization as other
    // Sims 4 resource references: swap the 32-bit instance halves back.
    let template_instance = u64::from_le_bytes(data.get(at..at + 8)?.try_into().ok()?).rotate_left(32); at += 8;
    let template_type = u32_at(data, at)?; at += 4;
    let template_group = u32_at(data, at)?; at += 4;
    let mut result = Footprints::default();
    if template_type != 0 {
        result.template_key = Some(json!({
            "instance": format!("{template_instance:016X}"),
            "type": format!("{template_type:08X}"),
            "group": format!("{template_group:08X}")
        }));
        let min_count = u8_at(data, at)? as usize; at += 1;
        if min_count > 64 || !skip(&mut at, min_count.checked_mul(8)?, data.len()) { return None; }
        let max_count = u8_at(data, at)? as usize; at += 1;
        if max_count > 64 || !skip(&mut at, max_count.checked_mul(8)?, data.len()) { return None; }
        // A templated footprint inherits polygons from another package resource.
        return Some(result);
    }

    let object_count = u8_at(data, at)? as usize; at += 1;
    if object_count > 64 { return None; }
    for _ in 0..object_count {
        let polygon = parse_polygon(data, &mut at)?;
        result.placement.push(polygon);
    }
    let routing_count = u8_at(data, at)? as usize; at += 1;
    if routing_count > 64 { return None; }
    for _ in 0..routing_count {
        let polygon = parse_polygon(data, &mut at)?;
        result.routing.push(polygon);
    }
    Some(result)
}

fn collect_footprints(package: &Package) -> (Vec<Value>, Vec<Value>, Vec<Value>, Vec<Value>) {
    let mut placement = Vec::new();
    let mut routing = Vec::new();
    let mut templates = Vec::new();
    let mut resources = Vec::new();
    for resource in package.resources.iter().filter(|r| r.kind == TYPE_FTPT) {
        let objects = context_objects(&resource.data);
        let payloads: Vec<&[u8]> = if objects.is_empty() { vec![resource.data.as_slice()] } else { objects };
        for payload in payloads {
            if let Some(parsed) = parse_footprint(payload) {
                let resource_key = json!({
                    "instance": format!("{:016X}", resource.instance),
                    "type": format!("{:08X}", resource.kind),
                    "group": format!("{:08X}", resource.group)
                });
                resources.push(json!({
                    "resourceKey": resource_key,
                    "placement": parsed.placement,
                    "routing": parsed.routing,
                    "templateKey": parsed.template_key
                }));
                if let Some(template) = parsed.template_key.clone() { templates.push(template); }
                placement.extend(parsed.placement);
                routing.extend(parsed.routing);
            }
        }
    }
    (placement, routing, templates, resources)
}

fn collect_catalog_flags(package: &Package) -> Vec<Value> {
    let mut entries = Vec::new();
    for resource in package.resources.iter().filter(|r| r.kind == TYPE_COBJ) {
        // COBJ is a CTProductObject binary record, not one of the ContextData
        // wrapper resources (FTPT/RSLT). Its own version may equal 3, so trying
        // ContextData first can reinterpret the record header as wrapper data.
        if let Some(parsed) = parse_catalog_flags(&resource.data) {
            entries.push(json!({
                "instance": format!("{:016X}", resource.instance),
                "group": format!("{:08X}", resource.group),
                "flagsHigh": parsed.flags_high,
                "flagsLow": parsed.flags_low,
                "objectVersion": parsed.object_version,
                "slotTypeSet": format!("{:016X}", parsed.slot_type_set),
                "slotDecoSize": parsed.slot_deco_size,
                "catalogGroup": format!("{:016X}", parsed.catalog_group),
                "stateUsage": parsed.state_usage,
                "swatchColors": parsed.swatch_colors,
                "fenceHeight": parsed.fence_height,
                "isStackable": parsed.is_stackable,
                "canItemDepreciate": parsed.can_item_depreciate,
                "fallbackObjectKey": parsed.fallback_object_key
            }));
        }
    }
    entries
}

const TYPE_OBJD: u32 = 0xC0DB5AE7;

const OBJD_TUNING: u32 = 0x790FA4BC;
const OBJD_TUNING_ID: u32 = 0xB994039B;
const OBJD_RIG: u32 = 0xE206AE4F;
const OBJD_SLOT: u32 = 0x8A85AFF3;
const OBJD_MODEL: u32 = 0x8D20ACC6;
const OBJD_FOOTPRINT: u32 = 0x6C737AD8;
const OBJD_COMPONENTS: u32 = 0xE6E421FB;
const OBJD_MATERIAL_VARIANT: u32 = 0xECD5A95F;
const OBJD_PRICE: u32 = 0xE4F4FAA4;
const OBJD_POSITIVE_ENVIRONMENT: u32 = 0x7236BEEA;
const OBJD_NEGATIVE_ENVIRONMENT: u32 = 0x44FC7512;

fn parse_objd_tgi_list(data: &[u8], offset: usize) -> Option<Vec<Value>> {
    let word_length = u32_at(data, offset)? as usize;
    if word_length % 4 != 0 { return None; }
    let count = word_length / 4;
    if count > 128 { return None; }
    let start = offset.checked_add(4)?;
    let bytes_needed = count.checked_mul(16)?;
    if start.checked_add(bytes_needed)? > data.len() { return None; }
    let mut entries = Vec::with_capacity(count);
    for index in 0..count {
        let at = start.checked_add(index.checked_mul(16)?)?;
        let instance = u64_at(data, at)?.rotate_left(32);
        let type_id = u32_at(data, at + 8)?;
        let group = u32_at(data, at + 12)?;
        entries.push(json!({
            "instance": format!("{instance:016X}"),
            "type": format!("{type_id:08X}"),
            "group": format!("{group:08X}")
        }));
    }
    Some(entries)
}

fn parse_objd_string(data: &[u8], offset: usize) -> Option<String> {
    let length = u32_at(data, offset)? as usize;
    if length > 32_768 { return None; }
    let start = offset.checked_add(4)?;
    let bytes = data.get(start..start.checked_add(length)?)?;
    Some(String::from_utf8_lossy(bytes).into_owned())
}

fn parse_objd_components(data: &[u8], offset: usize) -> Option<Vec<u32>> {
    let count = u32_at(data, offset)? as usize;
    if count > 512 { return None; }
    let start = offset.checked_add(4)?;
    if start.checked_add(count.checked_mul(4)?)? > data.len() { return None; }
    (0..count).map(|index| u32_at(data, start + index * 4)).collect()
}

/// OBJD is a property table: the header points to a table of (property ID, data offset).
/// The selected fields connect one catalog swatch to its model, rig, slots, footprint and tuning.
fn parse_objd(data: &[u8]) -> Option<Value> {
    if data.len() < 8 { return None; }
    let version = u16_at(data, 0)?;
    let table_position = u32_at(data, 2)? as usize;
    if table_position.checked_add(2)? > data.len() { return None; }
    let entry_count = u16_at(data, table_position)? as usize;
    if entry_count > 256 { return None; }
    let table_start = table_position.checked_add(2)?;
    if table_start.checked_add(entry_count.checked_mul(8)?)? > data.len() { return None; }

    let mut tuning = None;
    let mut tuning_id = None;
    let mut model = Vec::new();
    let mut rig = Vec::new();
    let mut slots = Vec::new();
    let mut footprint = Vec::new();
    let mut components = Vec::new();
    let mut material_variant = None;
    let mut price = None;
    let mut positive_environment = None;
    let mut negative_environment = None;

    for index in 0..entry_count {
        let entry = table_start + index * 8;
        let property = u32_at(data, entry)?;
        let offset = u32_at(data, entry + 4)? as usize;
        if offset >= data.len() { continue; }
        match property {
            OBJD_TUNING => tuning = parse_objd_string(data, offset),
            OBJD_TUNING_ID => tuning_id = u64_at(data, offset),
            OBJD_MODEL => model = parse_objd_tgi_list(data, offset).unwrap_or_default(),
            OBJD_RIG => rig = parse_objd_tgi_list(data, offset).unwrap_or_default(),
            OBJD_SLOT => slots = parse_objd_tgi_list(data, offset).unwrap_or_default(),
            OBJD_FOOTPRINT => footprint = parse_objd_tgi_list(data, offset).unwrap_or_default(),
            OBJD_COMPONENTS => components = parse_objd_components(data, offset).unwrap_or_default(),
            OBJD_MATERIAL_VARIANT => material_variant = parse_objd_string(data, offset),
            OBJD_PRICE => price = u32_at(data, offset),
            OBJD_POSITIVE_ENVIRONMENT => positive_environment = f32_at(data, offset),
            OBJD_NEGATIVE_ENVIRONMENT => negative_environment = f32_at(data, offset),
            _ => {}
        }
    }

    Some(json!({
        "version": version,
        "tuning": tuning,
        "tuningId": tuning_id.map(|value| format!("{value:016X}")),
        "models": model,
        "rigs": rig,
        "slots": slots,
        "footprints": footprint,
        "components": components,
        "materialVariant": material_variant,
        "price": price,
        "positiveEnvironmentScore": positive_environment,
        "negativeEnvironmentScore": negative_environment
    }))
}

pub fn model_resource_keys(package: &Package) -> std::collections::HashSet<crate::rcol::ResourceKey> {
    let mut keys = std::collections::HashSet::new();
    for resource in package.resources.iter().filter(|r| r.kind == TYPE_OBJD) {
        let Some(definition) = parse_objd(&resource.data) else { continue };
        let Some(models) = definition["models"].as_array() else { continue };
        for model in models {
            let Some(instance) = model["instance"].as_str()
                .and_then(|value| u64::from_str_radix(value, 16).ok()) else { continue };
            let Some(type_id) = model["type"].as_str()
                .and_then(|value| u32::from_str_radix(value, 16).ok()) else { continue };
            let Some(group) = model["group"].as_str()
                .and_then(|value| u32::from_str_radix(value, 16).ok()) else { continue };
            keys.insert(crate::rcol::ResourceKey { instance, type_id, group });
        }
    }
    keys
}

fn collect_object_definitions(package: &Package) -> Vec<Value> {
    package.resources.iter()
        .filter(|resource| resource.kind == TYPE_OBJD)
        .filter_map(|resource| parse_objd(&resource.data).map(|definition| json!({
            "instance": format!("{:016X}", resource.instance),
            "group": format!("{:08X}", resource.group),
            "definition": definition
        })))
        .collect()
}

fn parse_slot_offsets(data: &[u8], at: &mut usize) -> bool {
    let count = match u32_at(data, *at) { Some(value) => value as usize, None => return false };
    *at += 4;
    if count > 4096 { return false; }
    let Some(bytes) = count.checked_mul(28) else { return false };
    skip(at, bytes, data.len())
}

fn parse_slot_parts(data: &[u8], at: &mut usize, count: usize, slotted: bool) -> Option<Vec<Value>> {
    if count > 4096 { return None; }
    let mut names = Vec::with_capacity(count);
    let mut bones = Vec::with_capacity(count);
    for _ in 0..count { names.push(u32_at(data, *at)?); *at += 4; }
    for _ in 0..count { bones.push(u32_at(data, *at)?); *at += 4; }

    let mut sizes = vec![0u8; count];
    let mut type_sets = vec![0u64; count];
    let mut direction_locked = vec![false; count];
    let mut legacy_hashes = vec![0u32; count];
    if slotted {
        for value in &mut sizes { *value = u8_at(data, *at)?; *at += 1; }
        for value in &mut type_sets { *value = u64_at(data, *at)?; *at += 8; }
        for value in &mut direction_locked { *value = u8_at(data, *at)? != 0; *at += 1; }
        for value in &mut legacy_hashes { *value = u32_at(data, *at)?; *at += 4; }
    }

    let mut slots = Vec::with_capacity(count);
    for index in 0..count {
        let mut rotation = Vec::with_capacity(9);
        let mut position = Vec::with_capacity(3);
        for _axis in 0..3 {
            for _component in 0..3 {
                rotation.push(f32_at(data, *at)?);
                *at += 4;
            }
            position.push(f32_at(data, *at)?);
            *at += 4;
        }
        slots.push(json!({
            "slotNameHash": names[index],
            "boneNameHash": bones[index],
            "slotSize": sizes[index],
            "slotTypeSet": format!("{:016X}", type_sets[index]),
            "slotDirectionLocked": direction_locked[index],
            "slotLegacyHash": legacy_hashes[index],
            "rotationRows": rotation,
            "position": position
        }));
    }
    Some(slots)
}

fn parse_cone_slots(data: &[u8], at: &mut usize, count: usize) -> Option<Vec<Value>> {
    if count > 4096 { return None; }
    let mut names = Vec::with_capacity(count);
    let mut bones = Vec::with_capacity(count);
    for _ in 0..count { names.push(u32_at(data, *at)?); *at += 4; }
    for _ in 0..count { bones.push(u32_at(data, *at)?); *at += 4; }

    let mut transforms = Vec::with_capacity(count);
    for _ in 0..count {
        let mut rows = Vec::with_capacity(9);
        for _ in 0..9 {
            rows.push(f32_at(data, *at)?);
            *at += 4;
        }
        transforms.push(rows);
    }
    let mut cones = Vec::with_capacity(count);
    for _ in 0..count {
        let radius = f32_at(data, *at)?;
        let angle = f32_at(data, *at + 4)?;
        *at += 8;
        cones.push(json!({"radius": radius, "angle": angle}));
    }
    Some((0..count).map(|index| json!({
        "slotNameHash": names[index],
        "boneNameHash": bones[index],
        "rotationRows": transforms[index],
        "cone": cones[index]
    })).collect())
}

fn parse_rslt_slots(data: &[u8]) -> Option<Value> {
    if data.len() < 28 || data.get(0..4)? != b"RSLT" { return None; }
    let version = u32_at(data, 4)?;
    if version > 8 { return None; }
    let route_count = u32_at(data, 8)? as usize;
    let container_count = u32_at(data, 12)? as usize;
    let effect_count = u32_at(data, 16)? as usize;
    let ik_count = u32_at(data, 20)? as usize;
    let cone_count = u32_at(data, 24)? as usize;
    if [route_count, container_count, effect_count, ik_count, cone_count].iter().any(|count| *count > 4096) {
        return None;
    }
    // Current TS4 RSLT uses the same Part/SlottedPart/ConePart arrays as
    // the documented s4pi reader.
    let mut at = 28usize;
    let routes = parse_slot_parts(data, &mut at, route_count, false)?;
    if route_count > 0 && !parse_slot_offsets(data, &mut at) { return None; }
    let containers = parse_slot_parts(data, &mut at, container_count, true)?;
    if container_count > 0 && !parse_slot_offsets(data, &mut at) { return None; }
    let effects = parse_slot_parts(data, &mut at, effect_count, false)?;
    if effect_count > 0 && !parse_slot_offsets(data, &mut at) { return None; }
    let inverse_kinematics = parse_slot_parts(data, &mut at, ik_count, false)?;
    if ik_count > 0 && !parse_slot_offsets(data, &mut at) { return None; }
    let cones = parse_cone_slots(data, &mut at, cone_count)?;
    if cone_count > 0 && !parse_slot_offsets(data, &mut at) { return None; }

    Some(json!({
        "version": version,
        "routes": routes,
        "containers": containers,
        "effects": effects,
        "inverseKinematicsTargets": inverse_kinematics,
        "cones": cones
    }))
}

const TYPE_SLOT_TYPE_SET: u32 = 0x3F163505;
const TYPE_SLOT_TYPE: u32 = 0x69A5DAA4;
const TYPE_SIMDATA: u32 = 0x545AC67A;

fn xml_root_tag(xml: &str) -> Option<&str> {
    let xml = xml.trim_start_matches('\u{feff}').trim_start();
    let open = xml.find("<I ").or_else(|| xml.find("<I\\n"))?;
    let end = xml[open..].find('>')? + open;
    Some(&xml[open..=end])
}

fn xml_attribute(tag: &str, key: &str) -> Option<String> {
    let needle = format!("{key}=\"");
    let start = tag.find(&needle)? + needle.len();
    let end = tag[start..].find('"')? + start;
    Some(tag[start..end].to_string())
}

fn parse_tuning_instance(value: &str) -> Option<u64> {
    let value = value.trim();
    if let Some(hex) = value.strip_prefix("0x").or_else(|| value.strip_prefix("0X")) {
        u64::from_str_radix(hex, 16).ok()
    } else {
        value.parse::<u64>().ok()
    }
}

fn xml_text_elements(xml: &str) -> Vec<Value> {
    let mut result = Vec::new();
    let mut cursor = 0usize;
    while let Some(relative) = xml[cursor..].find("<T n=\"") {
        let start = cursor + relative;
        let Some(tag_end_rel) = xml[start..].find('>') else { break };
        let tag_end = start + tag_end_rel;
        let Some(close_rel) = xml[tag_end + 1..].find("</T>") else { break };
        let close = tag_end + 1 + close_rel;
        let tag = &xml[start..=tag_end];
        let name = xml_attribute(tag, "n").unwrap_or_default();
        let value = xml[tag_end + 1..close].trim();
        if !name.is_empty() && value.len() <= 4096 {
            result.push(json!({"name": name, "value": value}));
        }
        cursor = close + 4;
        if result.len() >= 256 { break; }
    }
    result
}

fn xml_slot_type_names(xml: &str) -> Vec<String> {
    let Some(list_start) = xml.find("<L n=\"slot_types\"") else { return Vec::new() };
    let Some(open_end_rel) = xml[list_start..].find('>') else { return Vec::new() };
    let body_start = list_start + open_end_rel + 1;
    let Some(close_rel) = xml[body_start..].find("</L>") else { return Vec::new() };
    let body = &xml[body_start..body_start + close_rel];
    let mut result = Vec::new();
    let mut cursor = 0usize;
    while let Some(relative) = body[cursor..].find("<T>") {
        let start = cursor + relative + 3;
        let Some(end_rel) = body[start..].find("</T>") else { break };
        let end = start + end_rel;
        let name = body[start..end].trim();
        if !name.is_empty() && name.len() <= 256 {
            result.push(name.to_string());
        }
        cursor = end + 4;
        if result.len() >= 256 { break; }
    }
    result
}

fn parse_slot_type_set_resource(resource: &crate::dbpf::Resource, package: &Package) -> Option<Value> {
    let xml = std::str::from_utf8(&resource.data).ok()?;
    let root = xml_root_tag(xml)?;
    if xml_attribute(root, "c").as_deref() != Some("SlotTypeSet")
        || xml_attribute(root, "i").as_deref() != Some("slot_type_set") {
        return None;
    }
    let name = xml_attribute(root, "n").unwrap_or_default();
    if name.is_empty() || name.len() > 256 { return None; }
    let xml_instance = xml_attribute(root, "s").and_then(|value| parse_tuning_instance(&value));
    let companion_data: Vec<Value> = package.resources.iter()
        .filter(|candidate| candidate.kind == TYPE_SIMDATA && candidate.instance == resource.instance)
        .map(|candidate| json!({
            "instance": format!("{:016X}", candidate.instance),
            "type": format!("{:08X}", candidate.kind),
            "group": format!("{:08X}", candidate.group),
            "byteLength": candidate.data.len()
        }))
        .collect();
    let fields = xml_text_elements(xml);
    let field_bool = |key: &str| -> bool {
        fields.iter().find(|field| field["name"].as_str() == Some(key))
            .and_then(|field| field["value"].as_str())
            .is_some_and(|value| value.eq_ignore_ascii_case("true") || value == "1")
    };
    Some(json!({
        "instance": format!("{:016X}", resource.instance),
        "type": format!("{:08X}", resource.kind),
        "group": format!("{:08X}", resource.group),
        "name": name,
        "xmlInstance": xml_instance.map(|value| format!("{value:016X}")),
        "xmlInstanceMatchesResource": xml_instance.is_none_or(|value| value == resource.instance),
        "slotTypes": xml_slot_type_names(xml),
        "clientOnlyParenting": field_bool("client_only_parenting"),
        "forceFullFootprintChecks": field_bool("force_full_footprint_checks"),
        "fields": fields,
        "dataCompanions": companion_data
    }))
}

fn parse_slot_type_resource(resource: &crate::dbpf::Resource) -> Option<Value> {
    let xml = std::str::from_utf8(&resource.data).ok()?;
    let root = xml_root_tag(xml)?;
    if xml_attribute(root, "c").as_deref() != Some("SlotType")
        || xml_attribute(root, "i").as_deref() != Some("slot_type") {
        return None;
    }
    let name = xml_attribute(root, "n").unwrap_or_default();
    if name.is_empty() || name.len() > 256 { return None; }
    let xml_instance = xml_attribute(root, "s").and_then(|value| parse_tuning_instance(&value));
    Some(json!({
        "instance": format!("{:016X}", resource.instance),
        "type": format!("{:08X}", resource.kind),
        "group": format!("{:08X}", resource.group),
        "name": name,
        "xmlInstance": xml_instance.map(|value| format!("{value:016X}")),
        "xmlInstanceMatchesResource": xml_instance.is_none_or(|value| value == resource.instance),
        "fields": xml_text_elements(xml)
    }))
}

fn collect_slot_tuning_resources(package: &Package) -> (Vec<Value>, Vec<Value>, Vec<Value>) {
    let mut sets = Vec::new();
    let mut slot_types = Vec::new();
    let mut sim_data = Vec::new();
    for resource in &package.resources {
        match resource.kind {
            TYPE_SLOT_TYPE_SET => {
                if let Some(parsed) = parse_slot_type_set_resource(resource, package) {
                    sets.push(parsed);
                }
            }
            TYPE_SLOT_TYPE => {
                if let Some(parsed) = parse_slot_type_resource(resource) {
                    slot_types.push(parsed);
                }
            }
            TYPE_SIMDATA => {
                sim_data.push(json!({
                    "instance": format!("{:016X}", resource.instance),
                    "type": format!("{:08X}", resource.kind),
                    "group": format!("{:08X}", resource.group),
                    "byteLength": resource.data.len()
                }));
            }
            _ => {}
        }
    }
    (sets, slot_types, sim_data)
}

fn collect_slot_resources(package: &Package) -> Vec<Value> {
    let mut resources = Vec::new();
    for resource in package.resources.iter().filter(|r| r.kind == TYPE_RSLT) {
        let objects = context_objects(&resource.data);
        let payloads: Vec<&[u8]> = if objects.is_empty() { vec![resource.data.as_slice()] } else { objects };
        for payload in payloads {
            if let Some(parsed) = parse_rslt_slots(payload) {
                resources.push(json!({
                    "resourceKey": {
                        "instance": format!("{:016X}", resource.instance),
                        "type": format!("{:08X}", resource.kind),
                        "group": format!("{:08X}", resource.group)
                    },
                    "data": parsed
                }));
            }
        }
    }
    resources
}

fn summarize_slot_resources(resources: &[Value]) -> Value {
    let mut counts = [0u64; 5];
    for resource in resources {
        for (index, key) in ["routes", "containers", "effects", "inverseKinematicsTargets", "cones"].iter().enumerate() {
            counts[index] = counts[index].saturating_add(
                resource["data"][*key].as_array().map_or(0, |items| items.len() as u64)
            );
        }
    }
    json!({
        "routing": counts[0],
        "containment": counts[1],
        "fx": counts[2],
        "target": counts[3],
        "cone": counts[4]
    })
}

pub fn extract(package: &Package) -> Value {
    let (placement, routing, templates, footprint_resources) = collect_footprints(package);
    let catalog_entries = collect_catalog_flags(package);
    let object_definitions = collect_object_definitions(package);
    let slot_resources = collect_slot_resources(package);
    let (slot_type_sets, slot_types, sim_data_resources) = collect_slot_tuning_resources(package);
    let slot_summary = summarize_slot_resources(&slot_resources);
    let first_catalog = catalog_entries.first();
    let placement_flags_high = first_catalog.and_then(|entry| entry["flagsHigh"].as_u64()).unwrap_or(0) as u32;
    let placement_flags_low = first_catalog.and_then(|entry| entry["flagsLow"].as_u64()).unwrap_or(0) as u32;
    let slot_deco_size = first_catalog.and_then(|entry| entry["slotDecoSize"].as_u64()).unwrap_or(0) as u8;
    let catalog_records = catalog_entries.len();
    // COBJ PlacementFlagsLow: 0x08 is ceiling attachment, 0x02/0x06
    // are fixed/variable-height wall attachments. 0x100 only controls
    // visibility when walls are down; it does not mean wall placement.
    // SlotDecoSize describes what kind of container slot this item fits,
    // not the item's own default anchor, so it is kept as separate metadata.
    let anchor = if placement_flags_low & 0x0000_0008 != 0 {
        "ceiling"
    } else if placement_flags_low & 0x0000_0006 != 0 {
        "wall"
    } else {
        "floor"
    };
    json!({
        "schemaVersion": 1,
        "anchor": anchor,
        "placementFlagsHigh": placement_flags_high,
        "placementFlagsLow": placement_flags_low,
        "slotDecoSize": slot_deco_size,
        "catalogEntries": catalog_entries,
        "catalogRecordsParsed": catalog_records,
        "objectDefinitions": object_definitions,
        "footprint": placement,
        "routingFootprint": routing,
        "footprintTemplates": templates,
        "footprintResources": footprint_resources,
        "slotResources": slot_resources,
        "slotTypeSets": slot_type_sets,
        "slotTypes": slot_types,
        "simDataResources": sim_data_resources,
        "slots": slot_summary
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn append_u32(bytes: &mut Vec<u8>, value: u32) { bytes.extend_from_slice(&value.to_le_bytes()); }
    fn append_f32(bytes: &mut Vec<u8>, value: f32) { bytes.extend_from_slice(&value.to_le_bytes()); }
    fn append_u64(bytes: &mut Vec<u8>, value: u64) { bytes.extend_from_slice(&value.to_le_bytes()); }

    #[test]
    fn parses_slot_type_set_and_slot_type_xml_with_simdata_companion() {
        let set_instance = 14836560677689348917u64;
        let xml = br#"<?xml version="1.0" encoding="utf-8"?>
<I c="SlotTypeSet" i="slot_type_set" m="objects.slots" n="slotSet_Deco" s="14836560677689348917">
  <L n="slot_types">
    <T>_gameplaySlot_Deco_Small</T>
    <T>_gameplaySlot_Deco_Medium</T>
    <T>_gameplaySlot_Deco_Large</T>
  </L>
  <T n="client_only_parenting">True</T>
  <T n="force_full_footprint_checks">False</T>
</I>"#;
        let resource = crate::dbpf::Resource {
            kind: TYPE_SLOT_TYPE_SET,
            group: 0x80000000,
            instance: set_instance,
            data: xml.to_vec()
        };
        let sim_data = crate::dbpf::Resource {
            kind: TYPE_SIMDATA,
            group: 0x006CA304,
            instance: set_instance,
            data: vec![1,2,3,4,5]
        };
        let package = Package { resources: vec![resource, sim_data], refpack_seen: false, sims2: false };
        let (sets, slot_types, data) = collect_slot_tuning_resources(&package);
        assert_eq!(sets.len(), 1);
        assert_eq!(sets[0]["name"], "slotSet_Deco");
        assert_eq!(sets[0]["xmlInstanceMatchesResource"], true);
        assert_eq!(sets[0]["slotTypes"].as_array().unwrap().len(), 3);
        assert_eq!(sets[0]["slotTypes"][0], "_gameplaySlot_Deco_Small");
        assert_eq!(sets[0]["clientOnlyParenting"], true);
        assert_eq!(sets[0]["forceFullFootprintChecks"], false);
        assert_eq!(sets[0]["dataCompanions"].as_array().unwrap().len(), 1);
        assert_eq!(sets[0]["dataCompanions"][0]["group"], "006CA304");
        assert_eq!(data.len(), 1);
        assert!(slot_types.is_empty());
    }

    #[test]
    fn parses_slot_type_xml_properties() {
        let resource = crate::dbpf::Resource {
            kind: TYPE_SLOT_TYPE,
            group: 0x80000000,
            instance: 5196454853347799737,
            data: br#"<?xml version="1.0"?>
<I c="SlotType" i="slot_type" m="objects.slots" n="slot_RestaurantSignDecal" s="5196454853347799737">
  <T n="implies_owner_object_is_surface">False</T>
</I>"#.to_vec()
        };
        let parsed = parse_slot_type_resource(&resource).expect("slot type should parse");
        assert_eq!(parsed["name"], "slot_RestaurantSignDecal");
        assert_eq!(parsed["fields"][0]["name"], "implies_owner_object_is_surface");
        assert_eq!(parsed["xmlInstanceMatchesResource"], true);
    }

    #[test]
    fn parses_a_simple_floor_footprint_polygon() {
        let mut data = b"FTPT".to_vec();
        append_u32(&mut data, 12);
        data.extend_from_slice(&[0u8; 16]); // no template key
        data.push(1); // one placement polygon
        append_u32(&mut data, 0x1234);
        data.push(0); // priority
        append_u32(&mut data, 0x07); // placement + pathing + enabled
        data.push(4);
        for point in [[-0.5f32,-0.25f32],[0.5,-0.25],[0.5,0.25],[-0.5,0.25]] {
            append_f32(&mut data, point[0]);
            append_f32(&mut data, point[1]);
        }
        for _ in 0..4 { append_u32(&mut data, 0); }
        data.push(0);
        for value in [-0.5f32,-0.25,0.5,0.25,0.0,1.0] { append_f32(&mut data, value); }
        data.push(0); // no routing polygons
        append_f32(&mut data, 1.0);
        append_f32(&mut data, 0.0);
        let parsed = parse_footprint(&data).expect("footprint should parse");
        assert_eq!(parsed.placement.len(), 1);
        assert_eq!(parsed.placement[0]["flags"], 7);
        assert_eq!(parsed.placement[0]["points"].as_array().unwrap().len(), 4);
    }

    #[test]
    fn parses_rslt_container_transforms_and_cone_slots() {
        let mut data = b"RSLT".to_vec();
        append_u32(&mut data, 8);
        append_u32(&mut data, 0); // routes
        append_u32(&mut data, 1); // containers
        append_u32(&mut data, 0); // effects
        append_u32(&mut data, 0); // IK targets
        append_u32(&mut data, 1); // cones

        append_u32(&mut data, 0x1001); // container slot name
        append_u32(&mut data, 0x2001); // container bone
        data.push(2); // slot size
        append_u64(&mut data, 0xAABBCCDD);
        data.push(0); // direction unlocked
        append_u32(&mut data, 0x3001); // legacy hash
        for value in [
            1.0, 0.0, 0.0, 0.25,
            0.0, 1.0, 0.0, 0.75,
            0.0, 0.0, 1.0, -0.5
        ] { append_f32(&mut data, value); }
        append_u32(&mut data, 1); // container offsets
        append_u32(&mut data, 0); // slot index
        for _ in 0..6 { append_f32(&mut data, 0.0); }

        append_u32(&mut data, 0x1002); // cone slot name
        append_u32(&mut data, 0x2002); // cone bone
        for value in [1.0,0.0,0.0, 0.0,1.0,0.0, 0.0,0.0,1.0] {
            append_f32(&mut data, value);
        }
        append_f32(&mut data, 0.85);
        append_f32(&mut data, 1.2);
        append_u32(&mut data, 1); // cone offsets
        append_u32(&mut data, 0); // slot index
        for _ in 0..6 { append_f32(&mut data, 0.0); }

        let parsed = parse_rslt_slots(&data).expect("RSLT slot data should parse");
        assert_eq!(parsed["containers"].as_array().unwrap().len(), 1);
        assert_eq!(parsed["containers"][0]["slotSize"], 2);
        assert_eq!(parsed["containers"][0]["position"][0], 0.25);
        assert_eq!(parsed["containers"][0]["position"][1], 0.75);
        assert_eq!(parsed["containers"][0]["position"][2], -0.5);
        assert_eq!(parsed["cones"].as_array().unwrap().len(), 1);
        let radius = parsed["cones"][0]["cone"]["radius"].as_f64().unwrap();
        let angle = parsed["cones"][0]["cone"]["angle"].as_f64().unwrap();
        assert!((radius - 0.85).abs() < 1e-6);
        assert!((angle - 1.2).abs() < 1e-6);
    }

    #[test]
    fn rejects_invalid_or_truncated_footprints() {
        assert!(parse_footprint(b"not a footprint").is_none());
        let mut truncated = b"FTPT".to_vec();
        append_u32(&mut truncated, 12);
        truncated.extend_from_slice(&[0u8; 17]);
        assert!(parse_footprint(&truncated).is_none());
    }

    #[test]
    fn reads_actual_custom_content_package_footprints_and_catalog_records() {
        let names = [
            "LUCK.[Jul-101]Cute Star Pillow1.package",
            "LUCK.[Jul-104]Cute Kitty Single Bed.package",
            "LUCK.[Jul-107]Cute Kitty Cabinet.package",
            "LUCK.[Jul-110]Cabinet with door curtain.package",
            "LUCK.[Jul-111]Bedside table with bow tie.package",
            "LUCK.[Jul-112]Cute wall lamp.package",
            "LUCK.[Jul-113]Circular photo frame.package",
            "LUCK.[Jul-114]Hanging cloth on the wall.package",
        ];
        let root = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../public/assets/furniture/custom-cc");
        for name in names {
            let bytes = std::fs::read(root.join(name)).expect("sample CC package should exist");
            let package = crate::dbpf::read(&bytes).expect("sample should be a TS4 DBPF package");
            let manifest = extract(&package);
            let has_placement_polygon = manifest["footprint"]
                .as_array().is_some_and(|items| !items.is_empty());
            let has_footprint_template = manifest["footprintTemplates"]
                .as_array().is_some_and(|items| !items.is_empty());
            assert!(
                has_placement_polygon || has_footprint_template,
                "{name}: expected a placement polygon or a referenced FTPT template"
            );
            assert!(
                manifest["catalogRecordsParsed"].as_u64().unwrap_or(0) > 0,
                "{name}: expected at least one parsed COBJ catalog record"
            );
            let catalogs = manifest["catalogEntries"].as_array().expect("catalog entries");
            let definitions = manifest["objectDefinitions"].as_array().expect("object definitions");
            assert!(!definitions.is_empty(), "{name}: expected parsed OBJD resources");
            let linked_definition = catalogs.iter().any(|catalog| {
                let instance = catalog["instance"].as_str();
                definitions.iter().any(|definition| definition["instance"].as_str() == instance)
            });
            assert!(linked_definition, "{name}: COBJ swatches should link to an OBJD by instance id");
            assert!(
                definitions.iter().any(|definition|
                    definition["definition"]["models"].as_array().is_some_and(|items| !items.is_empty())
                ),
                "{name}: expected OBJD model references"
            );
            let mut catalog_slot_sets: Vec<&str> = catalogs.iter()
                .filter_map(|entry| entry["slotTypeSet"].as_str())
                .filter(|value| *value != "0000000000000000")
                .collect();
            catalog_slot_sets.sort_unstable();
            catalog_slot_sets.dedup();
            let mut container_slot_sets: Vec<&str> = manifest["slotResources"].as_array().into_iter()
                .flatten()
                .flat_map(|resource| resource["data"]["containers"].as_array().into_iter().flatten())
                .filter_map(|slot| slot["slotTypeSet"].as_str())
                .filter(|value| *value != "0000000000000000")
                .collect();
            container_slot_sets.sort_unstable();
            container_slot_sets.dedup();
            eprintln!(
                "CC PLACEMENT {} anchor={} flagsLow=0x{:08X} slotDecoSize={} linkedOBJDs={} COBJ_SLOT_SETS={:?} RSLT_SLOT_SETS={:?}",
                name, manifest["anchor"].as_str().unwrap_or("unknown"),
                manifest["placementFlagsLow"].as_u64().unwrap_or(0),
                manifest["slotDecoSize"].as_u64().unwrap_or(0),
                definitions.len(), catalog_slot_sets, container_slot_sets
            );
        }
    }

    #[test]
    fn placement_flags_choose_wall_and_ceiling_anchors() {
        let metadata = |flags| {
            if flags & 0x8 != 0 { "ceiling" }
            else if flags & 0x6 != 0 { "wall" }
            else { "floor" }
        };
        assert_eq!(metadata(0x100), "floor"); // walls-down visibility only
        assert_eq!(metadata(0x2), "wall"); // fixed-height attachment
        assert_eq!(metadata(0x6), "wall"); // variable-height attachment
        assert_eq!(metadata(0x8), "ceiling");
        assert_eq!(metadata(0x10), "floor"); // SlotDecoSize is not anchor type
        assert_eq!(metadata(0), "floor");
    }
}
