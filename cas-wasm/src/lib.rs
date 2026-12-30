//! Browser-side reader for The Sims 3 DBPF packages.
//! The DBPF index and RefPack approach is adapted from czM000/Sims-3-Tools
//! (MIT). This module is intentionally read-only and only exposes bounded,
//! in-memory operations for untrusted files selected by the user.

use serde::Serialize;
use wasm_bindgen::prelude::*;

const HEADER_SIZE: usize = 96;
const MAX_RESOURCE_COUNT: usize = 200_000;
const MAX_INDEX_SIZE: usize = 32 * 1024 * 1024;
const MAX_PREVIEW_RESOURCE: usize = 2_000_000;
const MAX_GEOM_RESOURCE: usize = 16 * 1024 * 1024;
const CASP: u32 = 0x034A_EECB;
const GEOM: u32 = 0x015A_1849;
const BOND: u32 = 0x0355_E0A6;
const FACE: u32 = 0x0358_B08A;
const FBLN: u32 = 0xB52F_5055;
const VPXY: u32 = 0x7368_84F1;

#[derive(Clone, Debug)]
struct Entry {
    resource_type: u32,
    resource_group: u32,
    instance_hi: u32,
    instance_lo: u32,
    offset: usize,
    file_size: usize,
    mem_size: usize,
    compressed: bool,
}

impl Entry {
    fn instance(&self) -> u64 {
        ((self.instance_hi as u64) << 32) | self.instance_lo as u64
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ResourceSummary {
    index: usize,
    type_id: u32,
    type_hex: String,
    type_name: &'static str,
    group: u32,
    instance: String,
    file_size: usize,
    memory_size: usize,
    compressed: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PackageSummary {
    format: &'static str,
    game_hint: &'static str,
    resource_count: usize,
    cas_part_count: usize,
    geom_count: usize,
    image_count: usize,
    refpack_count: usize,
    looks_like_slider: bool,
    resources: Vec<ResourceSummary>,
}

fn read_u16(data: &[u8], offset: usize) -> Result<u16, String> {
    let end = offset.checked_add(2).ok_or("bad_offset")?;
    let bytes = data.get(offset..end).ok_or("unexpected_end_of_data")?;
    Ok(u16::from_le_bytes([bytes[0], bytes[1]]))
}

fn read_u32(data: &[u8], offset: usize) -> Result<u32, String> {
    let end = offset.checked_add(4).ok_or("bad_offset")?;
    let bytes = data.get(offset..end).ok_or("unexpected_end_of_data")?;
    Ok(u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]))
}

fn parse_package(data: &[u8]) -> Result<Vec<Entry>, String> {
    if data.len() < HEADER_SIZE || data.get(0..4) != Some(b"DBPF") {
        return Err("not_dbpf".into());
    }
    let major = read_u32(data, 4)?;
    if major != 2 {
        return Err("unsupported_dbpf_version".into());
    }

    let count = read_u32(data, 36)? as usize;
    let index_size = read_u32(data, 44)? as usize;
    let index_offset = read_u32(data, 64)? as usize;

    if count > MAX_RESOURCE_COUNT {
        return Err("too_many_resources".into());
    }
    if count == 0 {
        return Ok(Vec::new());
    }
    if index_size < 4 || index_size > MAX_INDEX_SIZE {
        return Err("bad_index_size".into());
    }
    let index_end = index_offset.checked_add(index_size).ok_or("bad_index_range")?;
    let index = data.get(index_offset..index_end).ok_or("bad_index_range")?;

    let flags = read_u32(index, 0)?;
    let mut cursor = 4usize;
    let mut constants = [None::<u32>; 8];
    for (bit, slot) in constants.iter_mut().enumerate() {
        if flags & (1u32 << bit) != 0 {
            *slot = Some(read_u32(index, cursor)?);
            cursor = cursor.checked_add(4).ok_or("bad_index")?;
        }
    }

    let mut entries = Vec::with_capacity(count);
    for _ in 0..count {
        let mut fields = [0u32; 8];
        for bit in 0..8 {
            fields[bit] = match constants[bit] {
                Some(value) => value,
                None => {
                    let value = read_u32(index, cursor)?;
                    cursor = cursor.checked_add(4).ok_or("bad_index")?;
                    value
                }
            };
        }

        let offset = fields[4] as usize;
        let file_size = (fields[5] & 0x7fff_ffff) as usize;
        let memory_size = fields[6] as usize;
        let end = offset.checked_add(file_size).ok_or("bad_resource_range")?;
        if end > data.len() {
            return Err("bad_resource_range".into());
        }
        if file_size > 64 * 1024 * 1024 || memory_size > 64 * 1024 * 1024 {
            return Err("resource_size_limit".into());
        }
        entries.push(Entry {
            resource_type: fields[0],
            resource_group: fields[1] & 0x00ff_ffff,
            instance_hi: fields[2],
            instance_lo: fields[3],
            offset,
            file_size,
            mem_size: memory_size,
            compressed: (fields[7] & 0xffff) == 0xffff,
        });
    }
    Ok(entries)
}

fn refpack_decompress(compressed: &[u8], expected_size: usize, max_size: usize) -> Result<Vec<u8>, String> {
    if compressed.len() < 2 || expected_size > max_size {
        return Err("preview_resource_limit".into());
    }
    let flags = compressed[0];
    if compressed[1] != 0xfb {
        return Err("bad_refpack_signature".into());
    }
    let mut pos = 2usize;
    if flags & 0x01 != 0 {
        pos = pos.checked_add(3).ok_or("bad_refpack_header")?;
    }
    pos = pos.checked_add(if flags & 0x80 != 0 { 4 } else { 3 }).ok_or("bad_refpack_header")?;
    if pos > compressed.len() {
        return Err("truncated_refpack_header".into());
    }

    let mut output = Vec::with_capacity(expected_size);
    loop {
        let command = *compressed.get(pos).ok_or("truncated_refpack_stream")?;
        pos += 1;

        if command & 0x80 == 0 {
            let second = *compressed.get(pos).ok_or("truncated_refpack_command")?;
            pos += 1;
            let literal_count = (command & 0x03) as usize;
            let end = pos.checked_add(literal_count).ok_or("bad_refpack_literal")?;
            output.extend_from_slice(compressed.get(pos..end).ok_or("truncated_refpack_literal")?);
            pos = end;
            let distance = (((command & 0x60) as usize) << 3) + second as usize + 1;
            let copy_count = (((command >> 2) & 0x07) + 3) as usize;
            copy_back(&mut output, distance, copy_count, max_size)?;
        } else if command & 0x40 == 0 {
            let second = *compressed.get(pos).ok_or("truncated_refpack_command")?;
            let third = *compressed.get(pos + 1).ok_or("truncated_refpack_command")?;
            pos += 2;
            let literal_count = (second >> 6) as usize;
            let end = pos.checked_add(literal_count).ok_or("bad_refpack_literal")?;
            output.extend_from_slice(compressed.get(pos..end).ok_or("truncated_refpack_literal")?);
            pos = end;
            let distance = (((second & 0x3f) as usize) << 8) + third as usize + 1;
            let copy_count = ((command & 0x3f) + 4) as usize;
            copy_back(&mut output, distance, copy_count, max_size)?;
        } else if command & 0x20 == 0 {
            let second = *compressed.get(pos).ok_or("truncated_refpack_command")?;
            let third = *compressed.get(pos + 1).ok_or("truncated_refpack_command")?;
            let fourth = *compressed.get(pos + 2).ok_or("truncated_refpack_command")?;
            pos += 3;
            let literal_count = (command & 0x03) as usize;
            let end = pos.checked_add(literal_count).ok_or("bad_refpack_literal")?;
            output.extend_from_slice(compressed.get(pos..end).ok_or("truncated_refpack_literal")?);
            pos = end;
            let distance = (((command & 0x10) as usize) << 12)
                + ((second as usize) << 8) + third as usize + 1;
            let copy_count = (((command & 0x0c) as usize) << 6) + fourth as usize + 5;
            copy_back(&mut output, distance, copy_count, max_size)?;
        } else {
            let raw_length = (((command & 0x1f) as usize) + 1) << 2;
            if raw_length <= 0x70 {
                let end = pos.checked_add(raw_length).ok_or("bad_refpack_literal")?;
                output.extend_from_slice(compressed.get(pos..end).ok_or("truncated_refpack_literal")?);
                pos = end;
            } else {
                let literal_count = (command & 0x03) as usize;
                let end = pos.checked_add(literal_count).ok_or("bad_refpack_literal")?;
                output.extend_from_slice(compressed.get(pos..end).ok_or("truncated_refpack_literal")?);
                break;
            }
        }

        if output.len() >= expected_size {
            break;
        }
        if output.len() > max_size {
            return Err("refpack_output_limit".into());
        }
    }
    if output.len() < expected_size {
        return Err("refpack_output_too_short".into());
    }
    output.truncate(expected_size);
    Ok(output)
}

fn copy_back(output: &mut Vec<u8>, distance: usize, count: usize, max_size: usize) -> Result<(), String> {
    if distance == 0 || distance > output.len() {
        return Err("bad_refpack_back_reference".into());
    }
    let mut source = output.len() - distance;
    for _ in 0..count {
        let byte = *output.get(source).ok_or("bad_refpack_back_reference")?;
        output.push(byte);
        source += 1;
        if output.len() > max_size {
            return Err("resource_output_limit".into());
        }
    }
    Ok(())
}

fn extract_with_limit(data: &[u8], entry: &Entry, max_size: usize) -> Result<Vec<u8>, String> {
    let end = entry.offset.checked_add(entry.file_size).ok_or("bad_resource_range")?;
    let raw = data.get(entry.offset..end).ok_or("bad_resource_range")?;
    if entry.mem_size > max_size || raw.len() > max_size {
        return Err("resource_output_limit".into());
    }
    if entry.compressed {
        refpack_decompress(raw, entry.mem_size, max_size)
    } else if raw.len() != entry.mem_size {
        Err("resource_size_mismatch".into())
    } else {
        Ok(raw.to_vec())
    }
}

fn extract(data: &[u8], entry: &Entry) -> Result<Vec<u8>, String> {
    extract_with_limit(data, entry, MAX_PREVIEW_RESOURCE)
}

fn type_name(id: u32) -> &'static str {
    match id {
        CASP => "CASP — peça de CAS",
        GEOM => "GEOM — malha de CAS",
        0x0166_1233 => "MODL — modelo de objeto",
        0x01d1_0f34 => "MLOD — malha de objeto",
        0x319e_4f1d => "OBJD — definição de objeto",
        0x02dc_343f => "OBJK — chave de objeto",
        0x00b2_d882 => "_IMG — textura DDS",
        0x8ffb_80f6 => "_ADS — textura DDS",
        0x2e75_c764 => "ICON — miniatura pequena",
        0x2e75_c765 => "ICON — miniatura média",
        0x2e75_c766 => "ICON — miniatura grande",
        0x2e75_c767 => "ICON — miniatura muito grande",
        BOND => "BOND — delta de osso",
        FACE => "FACE — morph facial",
        FBLN => "FBLN — unidade de blend",
        VPXY => "VPXY — proxy visual",
        0x0355_5ba8 => "TONE — cor de cabelo",
        0x0354_796a => "TONE — tom de pele",
        0x2205_57da => "STBL — tabela de textos",
        _ => "Recurso não classificado",
    }
}

fn package_summary(entries: &[Entry]) -> PackageSummary {
    let cas_part_count = entries.iter().filter(|e| e.resource_type == CASP).count();
    let geom_count = entries.iter().filter(|e| e.resource_type == GEOM).count();
    let image_count = entries.iter().filter(|e| matches!(e.resource_type, 0x00b2_d882 | 0x8ffb_80f6)).count();
    let refpack_count = entries.iter().filter(|e| e.compressed).count();
    // VPXY is common in ordinary object packages; by itself it is not a slider signal.
    let looks_like_slider = cas_part_count == 0
        && entries.iter().any(|e| matches!(e.resource_type, BOND | FACE | FBLN));
    let game_hint = if refpack_count > 0 || cas_part_count > 0 || geom_count > 0 {
        "Provável The Sims 3 (DBPF v2)"
    } else {
        "DBPF v2 — jogo/variante a confirmar"
    };
    let resources = entries.iter().enumerate().map(|(index, e)| ResourceSummary {
        index,
        type_id: e.resource_type,
        type_hex: format!("0x{:08X}", e.resource_type),
        type_name: type_name(e.resource_type),
        group: e.resource_group,
        instance: format!("0x{:016X}", e.instance()),
        file_size: e.file_size,
        memory_size: e.mem_size,
        compressed: e.compressed,
    }).collect();

    PackageSummary {
        format: "DBPF v2",
        game_hint,
        resource_count: entries.len(),
        cas_part_count,
        geom_count,
        image_count,
        refpack_count,
        looks_like_slider,
        resources,
    }
}

fn find_preview(data: &[u8], entries: &[Entry]) -> Result<Vec<u8>, String> {
    let mut candidates: Vec<&Entry> = entries.iter()
        .filter(|e| e.mem_size > 0 && e.mem_size <= MAX_PREVIEW_RESOURCE)
        .collect();
    candidates.sort_by_key(|e| e.mem_size);
    for entry in candidates {
        if let Ok(bytes) = extract(data, entry) {
            if bytes.starts_with(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a]) {
                return Ok(bytes);
            }
        }
    }
    Err("preview_not_found".into())
}

#[wasm_bindgen]
pub fn inspect_package(input: &[u8]) -> Result<String, JsValue> {
    let entries = parse_package(input).map_err(|e| JsValue::from_str(&e))?;
    serde_json::to_string(&package_summary(&entries)).map_err(|e| JsValue::from_str(&e.to_string()))
}

#[wasm_bindgen]
pub fn find_preview_image(input: &[u8]) -> Result<Vec<u8>, JsValue> {
    let entries = parse_package(input).map_err(|e| JsValue::from_str(&e))?;
    find_preview(input, &entries).map_err(|e| JsValue::from_str(&e))
}

/// Extract one GEOM resource from a TS3 package for the browser-side mesh reader.
/// The resource is returned as raw GEOM/RCOL bytes, never as a redistributed asset.
#[wasm_bindgen]
pub fn extract_geom_resource(input: &[u8], resource_index: u32) -> Result<Vec<u8>, JsValue> {
    let entries = parse_package(input).map_err(|e| JsValue::from_str(&e))?;
    let entry = entries.get(resource_index as usize).ok_or_else(|| JsValue::from_str("resource_index_out_of_range"))?;
    if entry.resource_type != GEOM {
        return Err(JsValue::from_str("selected_resource_is_not_geom"));
    }
    extract_with_limit(input, entry, MAX_GEOM_RESOURCE).map_err(|e| JsValue::from_str(&e))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn append_u32(bytes: &mut Vec<u8>, value: u32) {
        bytes.extend_from_slice(&value.to_le_bytes());
    }

    fn single_resource_package(kind: u32, payload: &[u8], compressed: bool) -> Vec<u8> {
        let mut bytes = vec![0u8; 96];
        bytes[0..4].copy_from_slice(b"DBPF");
        bytes[4..8].copy_from_slice(&2u32.to_le_bytes());
        bytes[36..40].copy_from_slice(&1u32.to_le_bytes());
        bytes[44..48].copy_from_slice(&36u32.to_le_bytes());
        bytes[64..68].copy_from_slice(&96u32.to_le_bytes());

        let payload_offset = 132u32;
        append_u32(&mut bytes, 0); // all index fields are repeated per entry
        append_u32(&mut bytes, kind);
        append_u32(&mut bytes, 0); // group
        append_u32(&mut bytes, 0); // instance high
        append_u32(&mut bytes, 42); // instance low
        append_u32(&mut bytes, payload_offset);
        append_u32(&mut bytes, payload.len() as u32);
        append_u32(&mut bytes, payload.len() as u32);
        append_u32(&mut bytes, if compressed { 0xffff } else { 0 });
        bytes.extend_from_slice(payload);
        bytes
    }

    #[test]
    fn reads_dbpf_v2_and_recognizes_casp_geom() {
        let package = single_resource_package(CASP, &[1, 2, 3, 4], false);
        let entries = parse_package(&package).expect("valid package");
        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].resource_type, CASP);
        assert_eq!(entries[0].instance(), 42);
    }

    #[test]
    fn rejects_non_dbpf_and_unsupported_versions() {
        assert_eq!(parse_package(&[0u8; 100]).unwrap_err(), "not_dbpf");
        let mut package = single_resource_package(GEOM, &[1, 2, 3], false);
        package[4..8].copy_from_slice(&1u32.to_le_bytes());
        assert_eq!(parse_package(&package).unwrap_err(), "unsupported_dbpf_version");
    }

    #[test]
    fn extracts_an_uncompressed_geom_resource_by_index() {
        let package = single_resource_package(GEOM, b"GEOM", false);
        assert_eq!(extract_geom_resource(&package, 0).expect("GEOM resource"), b"GEOM");
    }

    #[test]
    fn refpack_short_back_reference_decodes() {
        let mut compressed = vec![0x10, 0xfb, 0, 0, 10, 0xe0];
        compressed.extend_from_slice(b"HELL");
        compressed.extend_from_slice(&[0x09, 0x04, b'O']);
        assert_eq!(refpack_decompress(&compressed, 10, MAX_PREVIEW_RESOURCE).unwrap(), b"HELLOHELLO");
    }

    #[test]
    fn refuses_refpack_output_above_preview_limit() {
        assert_eq!(refpack_decompress(&[0x10, 0xfb, 0, 0, 1, 0xff], MAX_PREVIEW_RESOURCE + 1, MAX_PREVIEW_RESOURCE).unwrap_err(), "preview_resource_limit");
    }

    #[test]
    fn vpxy_alone_does_not_mark_an_object_package_as_slider() {
        let package = single_resource_package(VPXY, &[1, 2, 3, 4], false);
        let entries = parse_package(&package).expect("valid package");
        assert!(!package_summary(&entries).looks_like_slider);
    }

    #[test]
    fn bond_resource_can_mark_a_package_as_slider_without_casp() {
        let package = single_resource_package(BOND, &[1, 2, 3, 4], false);
        let entries = parse_package(&package).expect("valid package");
        assert!(package_summary(&entries).looks_like_slider);
    }
}
