//! The DBPF container reader used by the browser-side Sims CC converter.
//!
//! The resource index is validated before any resource bytes are copied or
//! decompressed. The browser converter intentionally supports DBPF v2 only;
//! DBPF v1 (The Sims 2) is rejected explicitly.

use std::io::Read;

pub const TYPE_IMG: u32 = 0x00B2D882;
pub const TYPE_MODL: u32 = 0x01661233;
pub const TYPE_MLOD: u32 = 0x01D10F34;
pub const TYPE_DIR: u32 = 0xE86B1EEF;
pub const TYPE_GMDC: u32 = 0xAC4F8687;
pub const TYPE_TXTR: u32 = 0x1C4A276C;
pub const TYPE_MATD: u32 = 0x49596978;
pub const TYPE_COBJ: u32 = 0x319E4F1D;
pub const TYPE_SLOT_TYPE_SET: u32 = 0x3F163505;
pub const TYPE_SLOT_TYPE: u32 = 0x69A5DAA4;
pub const TYPE_SIMDATA: u32 = 0x545AC67A;
pub const TYPE_FTPT: u32 = 0xD382BF57;
pub const TYPE_RSLT: u32 = 0xD3044521;
pub const TYPE_STBL: u32 = 0x220557DA;

const COMP_NONE: u16 = 0x0000;
const COMP_ZLIB: u16 = 0x5A42;
const COMP_INTERNAL: u16 = 0xFFFF;
const COMP_STREAM: u16 = 0xFFFE;
const COMP_DELETED: u16 = 0xFFE0;

const HEADER_SIZE: usize = 96;
const MAX_RESOURCE_COUNT: usize = 200_000;
const MAX_INDEX_SIZE: usize = 32 * 1024 * 1024;
const MAX_RESOURCE_BYTES: usize = 64 * 1024 * 1024;
const MAX_TOTAL_RESOURCE_BYTES: usize = 160 * 1024 * 1024;

#[derive(Debug)]
pub struct Resource {
    pub kind: u32,
    pub group: u32,
    pub instance: u64,
    pub data: Vec<u8>,
}

#[derive(Debug)]
pub struct Package {
    pub resources: Vec<Resource>,
    /// Set when an entry advertises RefPack, which is used by Sims 3.
    pub refpack_seen: bool,
    /// DBPF v1 (Sims 2) is rejected by this browser converter.
    pub sims2: bool,
}

impl Package {
    pub fn game(&self) -> &'static str {
        if self.sims2 {
            "Sims 2"
        } else if self.refpack_seen {
            "Sims 3"
        } else {
            "Sims 4"
        }
    }

    pub fn textures(&self) -> impl Iterator<Item = &Resource> {
        self.resources
            .iter()
            .filter(|resource| resource.kind == TYPE_IMG || resource.kind == TYPE_TXTR)
    }
}

fn slice_at(data: &[u8], at: usize, length: usize) -> Result<&[u8], String> {
    let end = at.checked_add(length).ok_or_else(|| "bad_index".to_string())?;
    data.get(at..end).ok_or_else(|| "bad_index".to_string())
}

fn u16_at(data: &[u8], at: usize) -> Result<u16, String> {
    let bytes = slice_at(data, at, 2)?;
    Ok(u16::from_le_bytes([bytes[0], bytes[1]]))
}

fn u32_at(data: &[u8], at: usize) -> Result<u32, String> {
    let bytes = slice_at(data, at, 4)?;
    Ok(u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]))
}

fn u64_at(data: &[u8], at: usize) -> Result<u64, String> {
    let bytes = slice_at(data, at, 8)?;
    let mut value = [0u8; 8];
    value.copy_from_slice(bytes);
    Ok(u64::from_le_bytes(value))
}

fn next_index_u32(index: &[u8], cursor: &mut usize) -> Result<u32, String> {
    let value = u32_at(index, *cursor)?;
    *cursor = cursor.checked_add(4).ok_or_else(|| "bad_index".to_string())?;
    Ok(value)
}

fn index_field(
    index: &[u8],
    cursor: &mut usize,
    constant: Option<u32>,
) -> Result<u32, String> {
    match constant {
        Some(value) => Ok(value),
        None => next_index_u32(index, cursor),
    }
}

fn inflate_zlib(raw: &[u8], expected_size: usize) -> Result<Vec<u8>, String> {
    if expected_size == 0 || expected_size > MAX_RESOURCE_BYTES {
        return Err("resource_decompressed_size_limit".into());
    }

    let limit = u64::try_from(expected_size)
        .map_err(|_| "resource_decompressed_size_limit".to_string())?
        .checked_add(1)
        .ok_or_else(|| "resource_decompressed_size_limit".to_string())?;

    let decoder = flate2::read::ZlibDecoder::new(raw).take(limit);
    let mut output = Vec::with_capacity(expected_size.min(4 * 1024 * 1024));
    read_bounded(decoder, &mut output)?;
    if output.len() != expected_size {
        return Err("resource_decompressed_size_mismatch".into());
    }
    Ok(output)
}

fn read_bounded<R: Read>(mut reader: R, output: &mut Vec<u8>) -> Result<(), String> {
    reader.read_to_end(output).map_err(|_| "resource_decompression_failed".to_string())?;
    Ok(())
}

/// Read one DBPF v2 Sims 3/4 package and validate every index/data boundary.
pub fn read(blob: &[u8]) -> Result<Package, String> {
    if blob.len() < HEADER_SIZE || blob.get(..4) != Some(b"DBPF") {
        return Err("not_dbpf".into());
    }

    let major = u32_at(blob, 4)?;
    if major == 1 {
        return Err("unsupported_dbpf_v1".into());
    }
    if major != 2 {
        return Err("unsupported_dbpf_version".into());
    }

    let entry_count = usize::try_from(u32_at(blob, 36)?)
        .map_err(|_| "bad_entry_count".to_string())?;
    if entry_count > MAX_RESOURCE_COUNT {
        return Err("too_many_resources".into());
    }

    let index_size = usize::try_from(u32_at(blob, 44)?)
        .map_err(|_| "bad_index".to_string())?;
    if index_size < 4 || index_size > MAX_INDEX_SIZE {
        return Err("bad_index".into());
    }

    let header_index_offset = u64_at(blob, 64)?;
    let index_offset = if header_index_offset == 0 {
        usize::try_from(u32_at(blob, 40)?).map_err(|_| "bad_index".to_string())?
    } else {
        usize::try_from(header_index_offset).map_err(|_| "bad_index".to_string())?
    };
    let index_end = index_offset
        .checked_add(index_size)
        .ok_or_else(|| "bad_index".to_string())?;
    let index = blob.get(index_offset..index_end).ok_or_else(|| "bad_index".to_string())?;

    let flags = u32_at(index, 0)?;
    let mut cursor = 4usize;
    let mut constants = [None::<u32>; 3];

    for (bit, slot) in [(0x1u32, 0usize), (0x2u32, 1usize), (0x4u32, 2usize)] {
        if flags & bit != 0 {
            constants[slot] = Some(next_index_u32(index, &mut cursor)?);
        }
    }

    let mut resources = Vec::with_capacity(entry_count);
    let mut refpack_seen = false;
    let mut total_resource_bytes = 0usize;

    for _ in 0..entry_count {
        let kind = index_field(index, &mut cursor, constants[0])?;
        let group = index_field(index, &mut cursor, constants[1])?;
        let instance_high = index_field(index, &mut cursor, constants[2])?;
        let instance_low = next_index_u32(index, &mut cursor)?;

        // The data portion of each DBPF v2 index entry is 16 bytes:
        // offset, stored size, unpacked size, compression marker and reserved.
        let offset = usize::try_from(next_index_u32(index, &mut cursor)?)
            .map_err(|_| "bad_resource_range".to_string())?;
        let size_field = next_index_u32(index, &mut cursor)?;
        let plain_size = usize::try_from(next_index_u32(index, &mut cursor)?)
            .map_err(|_| "bad_resource_size".to_string())?;
        let compression = u16_at(index, cursor)?;
        let _reserved = u16_at(index, cursor.checked_add(2).ok_or_else(|| "bad_index".to_string())?)?;
        cursor = cursor.checked_add(4).ok_or_else(|| "bad_index".to_string())?;

        let stored_size = usize::try_from(size_field & 0x7FFF_FFFF)
            .map_err(|_| "bad_resource_size".to_string())?;
        if stored_size > MAX_RESOURCE_BYTES {
            return Err("resource_stored_size_limit".into());
        }

        let resource_end = offset
            .checked_add(stored_size)
            .ok_or_else(|| "bad_resource_range".to_string())?;
        let raw = blob.get(offset..resource_end).ok_or_else(|| "bad_resource_range".to_string())?;

        // DBPF delta packages can retain tombstones in the index. They are not
        // live resources and must not make an otherwise valid package fail.
        if compression == COMP_DELETED {
            continue;
        }

        let data = match compression {
            COMP_NONE => raw.to_vec(),
            COMP_ZLIB => inflate_zlib(raw, plain_size)?,
            COMP_INTERNAL if matches!(kind, TYPE_STBL | TYPE_SIMDATA | TYPE_SLOT_TYPE_SET | TYPE_SLOT_TYPE) => {
                // These resources are metadata/tuning companions rather than geometry.
                // Keep them opaque when their payload uses internal compression: the
                // converter can still use the model resources, and the resource type
                // must not by itself classify a Sims 4 package as Sims 3 RefPack.
                raw.to_vec()
            }
            COMP_INTERNAL => {
                // The converter does not decode this compression variant for
                // geometry/material resources yet. Keep the game-detection
                // guard so we never feed compressed bytes to the RCOL parser.
                refpack_seen = true;
                raw.to_vec()
            }
            COMP_STREAM => raw.to_vec(),
            _ => return Err("unsupported_compression".into()),
        };

        total_resource_bytes = total_resource_bytes
            .checked_add(data.len())
            .ok_or_else(|| "resource_memory_limit".to_string())?;
        if total_resource_bytes > MAX_TOTAL_RESOURCE_BYTES {
            return Err("resource_memory_limit".into());
        }

        resources.push(Resource {
            kind,
            group,
            instance: ((instance_high as u64) << 32) | instance_low as u64,
            data,
        });
    }

    Ok(Package {
        resources,
        refpack_seen,
        sims2: false,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn one_resource_package() -> Vec<u8> {
        let mut bytes = vec![0u8; 136];
        bytes[0..4].copy_from_slice(b"DBPF");
        bytes[4..8].copy_from_slice(&2u32.to_le_bytes());
        bytes[8..12].copy_from_slice(&1u32.to_le_bytes());
        bytes[36..40].copy_from_slice(&1u32.to_le_bytes());
        bytes[44..48].copy_from_slice(&36u32.to_le_bytes());
        bytes[64..72].copy_from_slice(&100u64.to_le_bytes());
        bytes[96..100].copy_from_slice(&[1, 2, 3, 4]);

        // One non-compressed MLOD resource at offset 96, indexed at offset 100.
        bytes[100..104].copy_from_slice(&0u32.to_le_bytes());
        bytes[104..108].copy_from_slice(&TYPE_MLOD.to_le_bytes());
        bytes[108..112].copy_from_slice(&0u32.to_le_bytes());
        bytes[112..116].copy_from_slice(&0u32.to_le_bytes());
        bytes[116..120].copy_from_slice(&0x12345678u32.to_le_bytes());
        bytes[120..124].copy_from_slice(&96u32.to_le_bytes());
        bytes[124..128].copy_from_slice(&4u32.to_le_bytes());
        bytes[128..132].copy_from_slice(&4u32.to_le_bytes());
        bytes[132..134].copy_from_slice(&COMP_NONE.to_le_bytes());
        bytes
    }

    #[test]
    fn reads_a_valid_dbpf_v2_resource() {
        let package = read(&one_resource_package()).expect("valid DBPF v2");
        assert_eq!(package.game(), "Sims 4");
        assert_eq!(package.resources.len(), 1);
        assert_eq!(package.resources[0].kind, TYPE_MLOD);
        assert_eq!(package.resources[0].data, vec![1, 2, 3, 4]);
    }

    #[test]
    fn rejects_dbpf_v1_without_entering_legacy_parser() {
        let mut bytes = one_resource_package();
        bytes[4..8].copy_from_slice(&1u32.to_le_bytes());
        assert_eq!(read(&bytes).unwrap_err(), "unsupported_dbpf_v1");
    }

    #[test]
    fn rejects_resource_ranges_outside_the_package() {
        let mut bytes = one_resource_package();
        bytes[120..124].copy_from_slice(&u32::MAX.to_le_bytes());
        assert_eq!(read(&bytes).unwrap_err(), "bad_resource_range");
    }

    #[test]
    fn rejects_unreasonable_resource_counts_before_allocating() {
        let mut bytes = one_resource_package();
        bytes[36..40].copy_from_slice(&((MAX_RESOURCE_COUNT + 1) as u32).to_le_bytes());
        assert_eq!(read(&bytes).unwrap_err(), "too_many_resources");
    }

    #[test]
    fn rejects_truncated_constant_index_fields_without_panicking() {
        let mut bytes = one_resource_package();
        bytes[100..104].copy_from_slice(&7u32.to_le_bytes());
        bytes[44..48].copy_from_slice(&4u32.to_le_bytes());
        bytes.truncate(104);
        assert_eq!(read(&bytes).unwrap_err(), "bad_index");
    }

    #[test]
    fn internal_string_table_compression_does_not_misidentify_sims4_as_sims3() {
        let mut bytes = one_resource_package();
        // Convert the sole resource to STBL with DBPF's internal-compression marker.
        bytes[104..108].copy_from_slice(&TYPE_STBL.to_le_bytes());
        bytes[132..134].copy_from_slice(&COMP_INTERNAL.to_le_bytes());
        let package = read(&bytes).expect("opaque STBL should be retained");
        assert_eq!(package.game(), "Sims 4");
        assert_eq!(package.resources.len(), 1);
    }

    #[test]
    fn internal_simdata_is_preserved_without_marking_package_as_sims3_refpack() {
        let mut bytes = one_resource_package();
        bytes[104..108].copy_from_slice(&TYPE_SIMDATA.to_le_bytes());
        bytes[132..134].copy_from_slice(&COMP_INTERNAL.to_le_bytes());
        let package = read(&bytes).expect("opaque SimData should be preserved");
        assert_eq!(package.game(), "Sims 4");
        assert!(!package.refpack_seen);
        assert_eq!(package.resources[0].kind, TYPE_SIMDATA);
        assert_eq!(package.resources[0].data, vec![1,2,3,4]);
    }

    #[test]
    fn deleted_index_entries_are_ignored() {
        let mut bytes = one_resource_package();
        bytes[132..134].copy_from_slice(&COMP_DELETED.to_le_bytes());
        let package = read(&bytes).expect("deleted entry should be skipped");
        assert!(package.resources.is_empty());
    }

    #[test]
    fn rejects_declared_zlib_output_above_memory_limit_before_inflating() {
        let mut bytes = one_resource_package();
        bytes[128..132].copy_from_slice(&((MAX_RESOURCE_BYTES + 1) as u32).to_le_bytes());
        bytes[132..134].copy_from_slice(&COMP_ZLIB.to_le_bytes());
        assert_eq!(read(&bytes).unwrap_err(), "resource_decompressed_size_limit");
    }
}
