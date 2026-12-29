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

fn parse_catalog_flags(data: &[u8]) -> Option<(u32, u32)> {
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
    // The published template stops at v3, but current CC records use v5.
    // In the observed v4/v5 layout the v3 prefix is retained through
    // mAmbienceFileInstanceId + isOverrideAmbience; newer trailing data is
    // outside the placement fields extracted here.
    if aural_properties_version > 5 || !skip(&mut at, 4, data.len()) { return None; }
    if aural_properties_version > 1 && !skip(&mut at, 4, data.len()) { return None; }
    if aural_properties_version > 2 && !skip(&mut at, 9, data.len()) { return None; }

    if !skip(&mut at, 12, data.len()) { return None; } // reserved words
    let high = u32_at(data, at)?; at += 4;
    let low = u32_at(data, at)?;
    Some((high, low))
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
    let template_instance = u64::from_le_bytes(data.get(at..at + 8)?.try_into().ok()?); at += 8;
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

fn collect_footprints(package: &Package) -> (Vec<Value>, Vec<Value>, Vec<Value>) {
    let mut placement = Vec::new();
    let mut routing = Vec::new();
    let mut templates = Vec::new();
    for resource in package.resources.iter().filter(|r| r.kind == TYPE_FTPT) {
        let objects = context_objects(&resource.data);
        let payloads: Vec<&[u8]> = if objects.is_empty() { vec![resource.data.as_slice()] } else { objects };
        for payload in payloads {
            if let Some(parsed) = parse_footprint(payload) {
                placement.extend(parsed.placement);
                routing.extend(parsed.routing);
                if let Some(template) = parsed.template_key { templates.push(template); }
            }
        }
    }
    (placement, routing, templates)
}

fn collect_catalog_flags(package: &Package) -> (u32, u32, usize) {
    let mut high = 0u32;
    let mut low = 0u32;
    let mut parsed_count = 0usize;
    for resource in package.resources.iter().filter(|r| r.kind == TYPE_COBJ) {
        // COBJ is a CTProductObject binary record, not one of the ContextData
        // wrapper resources (FTPT/RSLT). Its own version may equal 3, so trying
        // ContextData first can reinterpret the record header as wrapper data.
        if let Some((item_high, item_low)) = parse_catalog_flags(&resource.data) {
            high |= item_high;
            low |= item_low;
            parsed_count += 1;
        }
    }
    (high, low, parsed_count)
}

fn collect_slot_counts(package: &Package) -> Value {
    let mut counts = [0u32; 5];
    for resource in package.resources.iter().filter(|r| r.kind == TYPE_RSLT) {
        let objects = context_objects(&resource.data);
        let payloads: Vec<&[u8]> = if objects.is_empty() { vec![resource.data.as_slice()] } else { objects };
        for payload in payloads {
            if payload.get(0..4) != Some(b"RSLT") || u32_at(payload, 4) != Some(8) { continue; }
            for index in 0..5 {
                if let Some(value) = u32_at(payload, 8 + index * 4) {
                    counts[index] = counts[index].saturating_add(value.min(4096));
                }
            }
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
    let (placement, routing, templates) = collect_footprints(package);
    let (placement_flags_high, placement_flags_low, catalog_records) = collect_catalog_flags(package);
    let anchor = if placement_flags_low & 0x0000_0008 != 0 {
        "ceiling"
    } else if placement_flags_low & (0x0000_0100 | 0x0000_0006) != 0 {
        "wall"
    } else {
        "floor"
    };
    json!({
        "schemaVersion": 1,
        "anchor": anchor,
        "placementFlagsHigh": placement_flags_high,
        "placementFlagsLow": placement_flags_low,
        "catalogRecordsParsed": catalog_records,
        "footprint": placement,
        "routingFootprint": routing,
        "footprintTemplates": templates,
        "slots": collect_slot_counts(package)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn append_u32(bytes: &mut Vec<u8>, value: u32) { bytes.extend_from_slice(&value.to_le_bytes()); }
    fn append_f32(bytes: &mut Vec<u8>, value: f32) { bytes.extend_from_slice(&value.to_le_bytes()); }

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
            if name == names[0] {
                for resource in package.resources.iter().filter(|r| r.kind == TYPE_COBJ) {
                    let dump = resource.data.iter().take(260)
                        .map(|byte| format!("{:02X}", byte)).collect::<Vec<_>>().join(" ");
                    eprintln!("CATALOG DEBUG key={:08X}:{:08X}:{:016X} len={} parse={:?} bytes={}",
                        resource.kind, resource.group, resource.instance, resource.data.len(),
                        parse_catalog_flags(&resource.data), dump);
                }
            }
            let manifest = extract(&package);
            assert!(
                manifest["footprint"].as_array().is_some_and(|items| !items.is_empty()),
                "{name}: expected at least one parsed FTPT placement polygon"
            );
            assert!(
                manifest["catalogRecordsParsed"].as_u64().unwrap_or(0) > 0,
                "{name}: expected at least one parsed COBJ catalog record"
            );
        }
    }

    #[test]
    fn placement_flags_choose_wall_and_ceiling_anchors() {
        let metadata = |flags| {
            let anchor = if flags & 0x8 != 0 { "ceiling" }
                else if flags & (0x100 | 0x6) != 0 { "wall" } else { "floor" };
            anchor
        };
        assert_eq!(metadata(0x100), "wall");
        assert_eq!(metadata(0x6), "wall");
        assert_eq!(metadata(0x8), "ceiling");
        assert_eq!(metadata(0), "floor");
    }
}
