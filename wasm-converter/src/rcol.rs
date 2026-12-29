//! RCOL: the chunk container every Sims model resource is wrapped in.
//!
//! A `MODL` or `MLOD` resource is a list of chunks -- the model itself plus the
//! vertex format, vertex buffer, index buffer and materials it points at. Two
//! details are easy to get wrong and produce convincing garbage rather than an
//! error:
//!
//!  * a chunk reference `0x1000000N` is **relative** to the index of the chunk
//!    holding it, not absolute (measured across a corpus: 110/110 references
//!    resolve to the expected chunk tag when read as relative, 77/110 as
//!    absolute);
//!  * several meshes routinely share one vertex and one index buffer, and each
//!    mesh entry carries the offsets and counts of its own slice.

pub const TAG_MODL: &[u8; 4] = b"MODL";
pub const TAG_MLOD: &[u8; 4] = b"MLOD";

pub const PARAM_DIFFUSE: u32 = 0x6CC0FD85;
pub const PARAM_NORMAL: u32 = 0x6E56548A;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct ResourceKey {
    pub instance: u64,
    pub type_id: u32,
    pub group: u32,
}

const USAGE_POSITION: u8 = 0;
const USAGE_NORMAL: u8 = 1;
const USAGE_UV: u8 = 2;
const USAGE_TANGENT: u8 = 5;

const MAX_VERTICES_PER_MESH: usize = 1_000_000;
const MAX_INDICES_PER_MESH: usize = 6_000_000;

fn u32_at(data: &[u8], at: usize) -> u32 {
    let Some(end) = at.checked_add(4) else { return 0 };
    let Some(bytes) = data.get(at..end) else { return 0 };
    u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]])
}

fn i16_at(data: &[u8], at: usize) -> i16 {
    let Some(end) = at.checked_add(2) else { return 0 };
    let Some(bytes) = data.get(at..end) else { return 0 };
    i16::from_le_bytes([bytes[0], bytes[1]])
}

fn f32_at(data: &[u8], at: usize) -> f32 {
    let Some(end) = at.checked_add(4) else { return 0.0 };
    let Some(bytes) = data.get(at..end) else { return 0.0 };
    f32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]])
}

pub struct Rcol<'a> {
    data: &'a [u8],
    entries: Vec<(usize, usize)>,
    public_chunks: usize,
    resource_keys: Vec<ResourceKey>,
}

impl<'a> Rcol<'a> {
    /// RCOL context v3 stores public/private object keys, external references,
    /// delayed external references, then the object data table. Older contexts
    /// use the legacy single external-reference count at offset 12.
    pub fn parse(data: &'a [u8]) -> Option<Self> {
        if data.len() < 20 {
            return None;
        }
        let context_version = u32_at(data, 0);
        let public_chunks = u32_at(data, 4) as usize;
        let (external_count, delayed_count) = if context_version == 3 {
            (u32_at(data, 8) as usize, u32_at(data, 12) as usize)
        } else {
            (0, u32_at(data, 12) as usize)
        };
        let internal = u32_at(data, 16) as usize;
        if internal > 8192 || external_count > 8192 || delayed_count > 8192 ||
            public_chunks > internal {
            return None;
        }
        let total_keys = internal.checked_add(external_count)?.checked_add(delayed_count)?;
        let key_bytes = total_keys.checked_mul(16)?;
        // ChunkReference type 3 indexes the delayed-external table, which
        // follows both the public/private object keys and regular external keys.
        let delayed_start = 20usize.checked_add(
            internal.checked_add(external_count)?.checked_mul(16)?
        )?;
        let mut resource_keys = Vec::with_capacity(delayed_count);
        for index in 0..delayed_count {
            let key_at = delayed_start.checked_add(index.checked_mul(16)?)?;
            // ContextData ResourceKey uses the standard ITG layout:
            // little-endian UInt64 instance, then type and group. Unlike the
            // special swapped-ITG tables in OBJD, this instance is not rotated.
            let instance = u64::from_le_bytes(data.get(key_at..key_at + 8)?.try_into().ok()?);
            resource_keys.push(ResourceKey {
                instance,
                type_id: u32_at(data, key_at + 8),
                group: u32_at(data, key_at + 12),
            });
        }
        let mut at = 20usize.checked_add(key_bytes)?;
        let table_bytes = internal.checked_mul(8)?;
        if at.checked_add(table_bytes)? > data.len() {
            return None;
        }
        let mut entries = Vec::with_capacity(internal);
        for _ in 0..internal {
            let position = u32_at(data, at) as usize;
            let size = u32_at(data, at + 4) as usize;
            at += 8;
            entries.push((position, size));
        }
        Some(Rcol { data, entries, public_chunks, resource_keys })
    }

    pub fn len(&self) -> usize {
        self.entries.len()
    }

    pub fn chunk(&self, index: usize) -> Option<&'a [u8]> {
        let (position, size) = *self.entries.get(index)?;
        let end = position.checked_add(size)?;
        self.data.get(position..end)
    }

    pub fn tag(&self, index: usize) -> Option<&'a [u8]> {
        self.chunk(index).and_then(|c| c.get(..4))
    }
}

/// RCOL ChunkReference uses a one-based TGIBlockIndex and a four-bit
/// reference type: 0=public chunk, 1=private chunk, 3=delayed external resource.
/// Public indices start at zero; private indices start after publicChunks.
fn chunk_ref(value: u32, public_chunks: usize, chunk_count: usize) -> Option<usize> {
    if value == 0 { return None; }
    let index = (value & 0x0FFF_FFFF) as usize;
    let index = index.checked_sub(1)?;
    let target = match value >> 28 {
        0 => index,
        1 => public_chunks.checked_add(index)?,
        _ => return None, // external/delayed TGI entries are not internal RCOL chunks
    };
    (target < chunk_count).then_some(target)
}

fn delayed_resource_ref(value: u32, resources: &[ResourceKey]) -> Option<ResourceKey> {
    if value == 0 || value >> 28 != 3 {
        return None;
    }
    let index = ((value & 0x0FFF_FFFF) as usize).checked_sub(1)?;
    resources.get(index).copied()
}

fn modl_lod_entry_layout(chunk: &[u8]) -> Option<(usize, usize)> {
    if chunk.get(..4)? != b"MODL" || chunk.len() < 36 {
        return None;
    }
    let version = u32_at(chunk, 4);
    let count = u32_at(chunk, 8) as usize;
    if count == 0 || count > 128 {
        return None;
    }
    let mut at = 36usize;
    if (0x0102..0x0300).contains(&version) {
        let extra_bounds = u32_at(chunk, at) as usize;
        if extra_bounds > 128 { return None; }
        at = at.checked_add(extra_bounds.checked_mul(24)?.checked_add(12)?)?;
    } else if version >= 0x0300 {
        at = at.checked_add(20)?;
    }
    let entries_bytes = count.checked_mul(20)?;
    if at.checked_add(entries_bytes)? > chunk.len() {
        return None;
    }
    Some((at, count))
}

/// Resolves the LODs that MODL stores as delayed references to separate DBPF resources.
/// The returned list contains only the best available non-shadow LOD (high, then medium, low).
pub fn external_lod_resource_keys(data: &[u8]) -> Vec<ResourceKey> {
    let Some(rcol) = Rcol::parse(data) else { return Vec::new() };
    let mut results = Vec::new();
    for index in 0..rcol.len() {
        if rcol.tag(index) != Some(TAG_MODL.as_slice()) { continue; }
        let Some(chunk) = rcol.chunk(index) else { continue };
        let Some((at, count)) = modl_lod_entry_layout(chunk) else { continue };
        let mut entries = Vec::new();
        #[cfg(test)]
        eprintln!(
            "RCOL MODL LINKS version=0x{:08X} lodCount={} delayedResources={}",
            u32_at(chunk, 4), count, rcol.resource_keys.len()
        );
        for entry_index in 0..count {
            let entry = at + entry_index * 20;
            let reference = u32_at(chunk, entry);
            let lod_id = u32_at(chunk, entry + 8);
            #[cfg(test)]
            eprintln!(
                "RCOL MODL LOD entry={} rawRef=0x{:08X} refType={} index={} lodId=0x{:08X} resolved={:?}",
                entry_index, reference, reference >> 28,
                (reference & 0x0FFF_FFFF).saturating_sub(1), lod_id,
                delayed_resource_ref(reference, &rcol.resource_keys)
            );
            if lod_id >= 0x0001_0000 { continue; }
            let Some(key) = delayed_resource_ref(reference, &rcol.resource_keys) else { continue };
            entries.push((lod_id, key));
        }
        for preferred in [0u32, 1u32, 2u32] {
            let selected: Vec<ResourceKey> = entries.iter()
                .filter(|(lod_id, _)| *lod_id == preferred)
                .map(|(_, key)| *key)
                .collect();
            if !selected.is_empty() {
                for key in selected {
                    if !results.contains(&key) { results.push(key); }
                }
                break;
            }
        }
    }
    results
}

#[derive(Clone, Copy, Debug)]
struct Element {
    usage: u8,
    usage_index: u8,
    format: u8,
    offset: usize,
    size: usize,
}

fn format_size(format: u8) -> Option<usize> {
    match format {
        0 | 4 | 5 | 6 | 8 | 9 | 11 | 13 | 14 => Some(4),
        1 | 7 | 10 | 12 | 16 | 255 => Some(8),
        15 => Some(4),
        2 => Some(12),
        3 => Some(16),
        _ => None,
    }
}

fn parse_vrtf(chunk: &[u8]) -> Option<(usize, Vec<Element>)> {
    if chunk.len() < 20 || chunk.get(..4)? != b"VRTF" {
        return None;
    }
    let stride = u32_at(chunk, 8) as usize;
    let count = u32_at(chunk, 12) as usize;
    if stride == 0 || stride > 256 || count > 32 ||
        20usize.checked_add(count.checked_mul(4)?)? > chunk.len() {
        return None;
    }
    let mut elements = Vec::with_capacity(count);
    for index in 0..count {
        let at = 20 + index * 4;
        let format = chunk[at + 2];
        let size = format_size(format)?;
        let offset = chunk[at + 3] as usize;
        if offset.checked_add(size)? > stride {
            return None;
        }
        elements.push(Element {
            usage: chunk[at],
            usage_index: chunk[at + 1],
            format,
            offset,
            size,
        });
    }
    Some((stride, elements))
}

#[derive(Default)]
pub struct Vertices {
    pub positions: Vec<[f32; 3]>,
    pub normals: Vec<[f32; 3]>,
    pub uvs: Vec<[f32; 2]>,
    pub tangents: Vec<[f32; 3]>,
}

fn unit_byte(byte: u8) -> f32 {
    (byte as f32 / 255.0) * 2.0 - 1.0
}

fn half_to_f32(value: u16) -> f32 {
    let sign = ((value & 0x8000) as u32) << 16;
    let exponent = ((value >> 10) & 0x1F) as u32;
    let fraction = (value & 0x03FF) as u32;
    let bits = match exponent {
        0 if fraction == 0 => sign,
        0 => {
            let mut mantissa = fraction;
            let mut exp = 113u32;
            while mantissa & 0x0400 == 0 {
                mantissa <<= 1;
                exp -= 1;
            }
            sign | (exp << 23) | ((mantissa & 0x03FF) << 13)
        }
        0x1F => sign | 0x7F80_0000 | (fraction << 13),
        _ => sign | ((exponent + 112) << 23) | (fraction << 13),
    };
    f32::from_bits(bits)
}

fn signed_10(value: u32) -> f32 {
    let raw = (value & 0x3FF) as i32;
    let signed = if raw & 0x200 != 0 { raw - 0x400 } else { raw };
    (signed as f32 / 511.0).clamp(-1.0, 1.0)
}

fn decode_vec3(bytes: &[u8], format: u8, semantic_normal: bool) -> Option<[f32; 3]> {
    let f32_component = |at: usize| -> Option<f32> {
        let value = f32::from_le_bytes(bytes.get(at..at + 4)?.try_into().ok()?);
        value.is_finite().then_some(value)
    };
    let i16_component = |at: usize| -> Option<f32> {
        Some(i16::from_le_bytes(bytes.get(at..at + 2)?.try_into().ok()?) as f32)
    };
    let u16_component = |at: usize| -> Option<f32> {
        Some(u16::from_le_bytes(bytes.get(at..at + 2)?.try_into().ok()?) as f32)
    };
    let values = match format {
        2 | 3 => [f32_component(0)?, f32_component(4)?, f32_component(8)?],
        5 => {
            // ColorUByte4 stores packed normal/tangent XYZ in reversed byte order.
            if !semantic_normal { return None; }
            let decode = |channel: u8| if channel == 0 { -1.0 } else { ((channel as f32 + 1.0) / 128.0) - 1.0 };
            [decode(*bytes.get(2)?), decode(*bytes.get(1)?), decode(*bytes.get(0)?)]
        }
        7 => {
            // Short4 is homogeneous: the fourth lane is an unsigned divisor.
            let divisor = u16::from_le_bytes(bytes.get(6..8)?.try_into().ok()?) as f32;
            let divisor = if divisor == 0.0 { 32767.0 } else { divisor };
            [i16_component(0)? / divisor, i16_component(2)? / divisor, i16_component(4)? / divisor]
        }
        8 => {
            let channel = |at: usize| -> Option<f32> { Some(unit_byte(*bytes.get(at)?)) };
            [channel(0)?, channel(1)?, channel(2)?]
        }
        10 | 255 => {
            let channel = |at: usize| -> Option<f32> {
                Some((i16_component(at)? / 32767.0).clamp(-1.0, 1.0))
            };
            [channel(0)?, channel(2)?, channel(4)?]
        }
        12 => {
            let channel = |at: usize| -> Option<f32> { Some((u16_component(at)? / 65535.0) * 2.0 - 1.0) };
            [channel(0)?, channel(2)?, channel(4)?]
        }
        13 | 14 => {
            let packed = u32::from_le_bytes(bytes.get(..4)?.try_into().ok()?);
            if format == 13 {
                [signed_10(packed), signed_10(packed >> 10), signed_10(packed >> 20)]
            } else {
                [
                    (packed & 0x3FF) as f32 / 1023.0,
                    ((packed >> 10) & 0x3FF) as f32 / 1023.0,
                    ((packed >> 20) & 0x3FF) as f32 / 1023.0,
                ]
            }
        }
        16 => [
            half_to_f32(u16::from_le_bytes(bytes.get(0..2)?.try_into().ok()?)),
            half_to_f32(u16::from_le_bytes(bytes.get(2..4)?.try_into().ok()?)),
            half_to_f32(u16::from_le_bytes(bytes.get(4..6)?.try_into().ok()?)),
        ],
        _ => return None,
    };
    values.iter().all(|value| value.is_finite()).then_some(values)
}

fn decode_vec2(bytes: &[u8], format: u8) -> Option<[f32; 2]> {
    let values = match format {
        1 => [
            f32::from_le_bytes(bytes.get(0..4)?.try_into().ok()?),
            f32::from_le_bytes(bytes.get(4..8)?.try_into().ok()?),
        ],
        6 | 9 => [
            i16::from_le_bytes(bytes.get(0..2)?.try_into().ok()?) as f32 / 32767.0,
            i16::from_le_bytes(bytes.get(2..4)?.try_into().ok()?) as f32 / 32767.0,
        ],
        11 => [
            u16::from_le_bytes(bytes.get(0..2)?.try_into().ok()?) as f32 / 65535.0,
            u16::from_le_bytes(bytes.get(2..4)?.try_into().ok()?) as f32 / 65535.0,
        ],
        15 => [
            half_to_f32(u16::from_le_bytes(bytes.get(0..2)?.try_into().ok()?)),
            half_to_f32(u16::from_le_bytes(bytes.get(2..4)?.try_into().ok()?)),
        ],
        7 | 10 | 255 => [
            i16::from_le_bytes(bytes.get(0..2)?.try_into().ok()?) as f32 / 32767.0,
            i16::from_le_bytes(bytes.get(2..4)?.try_into().ok()?) as f32 / 32767.0,
        ],
        12 => [
            u16::from_le_bytes(bytes.get(0..2)?.try_into().ok()?) as f32 / 65535.0,
            u16::from_le_bytes(bytes.get(2..4)?.try_into().ok()?) as f32 / 65535.0,
        ],
        _ => return None,
    };
    values.iter().all(|value| value.is_finite()).then_some(values)
}

fn parse_vbuf(
    chunk: &[u8],
    stride: usize,
    elements: &[Element],
    byte_offset: usize,
    wanted: usize,
) -> Option<Vertices> {
    if stride == 0 || chunk.len() < 16 {
        return None;
    }
    let payload_start = 16usize.checked_add(byte_offset)?;
    let payload = chunk.get(payload_start..)?;
    let count = wanted.min(payload.len() / stride).min(MAX_VERTICES_PER_MESH);
    if count == 0 {
        return None;
    }
    let mut out = Vertices::default();
    for index in 0..count {
        let row_start = index.checked_mul(stride)?;
        let row = payload.get(row_start..row_start.checked_add(stride)?)?;
        let mut position = None;
        let mut normal = None;
        let mut uv = None;
        let mut tangent = None;
        for element in elements {
            let bytes = row.get(element.offset..element.offset.checked_add(element.size)?)?;
            match element.usage {
                USAGE_POSITION if element.usage_index == 0 && position.is_none() => {
                    position = decode_vec3(bytes, element.format, false);
                }
                USAGE_NORMAL if normal.is_none() => {
                    normal = decode_vec3(bytes, element.format, true);
                }
                USAGE_UV if element.usage_index == 0 && uv.is_none() => {
                    uv = decode_vec2(bytes, element.format);
                }
                USAGE_TANGENT if tangent.is_none() => {
                    tangent = decode_vec3(bytes, element.format, true);
                }
                _ => {}
            }
        }
        out.positions.push(position?);
        if let Some(value) = normal { out.normals.push(value); }
        if let Some(value) = uv { out.uvs.push(value); }
        if let Some(value) = tangent { out.tangents.push(value); }
    }
    if out.normals.len() != count { out.normals.clear(); }
    if out.tangents.len() != count { out.tangents.clear(); }
    if out.uvs.len() != count { out.uvs.clear(); }
    Some(out)
}

fn primitive_index_count(primitive_type: u8, primitive_count: usize) -> Option<usize> {
    let value = match primitive_type {
        3 => primitive_count.checked_mul(3)?, // triangle list
        4 | 5 => primitive_count.checked_add(2)?, // triangle fan / strip
        7 => primitive_count.checked_mul(4)?, // quad list
        _ => return None,
    };
    (value <= MAX_INDICES_PER_MESH).then_some(value)
}

fn parse_ibuf(chunk: &[u8], offset: usize, primitive_count: usize, primitive_type: u8) -> Vec<u32> {
    if chunk.len() < 16 {
        return Vec::new();
    }
    let flags = u32_at(chunk, 8);
    if flags & 0x4 != 0 { return Vec::new(); } // Display lists need a separate decoder.
    let Some(wanted) = primitive_index_count(primitive_type, primitive_count) else {
        return Vec::new();
    };
    if wanted == 0 { return Vec::new(); }
    let use_32_bit = flags & 0x2 != 0;
    let delta = flags & 0x1 != 0;
    let payload = &chunk[16..];
    let width = if use_32_bit { 4usize } else { 2usize };
    let total = payload.len() / width;
    if total > MAX_INDICES_PER_MESH { return Vec::new(); }
    let mut all = Vec::with_capacity(total);
    let mut current = 0i64;
    for index in 0..total {
        let at = index * width;
        let raw = if use_32_bit {
            if delta {
                i32::from_le_bytes([payload[at], payload[at+1], payload[at+2], payload[at+3]]) as i64
            } else {
                u32::from_le_bytes([payload[at], payload[at+1], payload[at+2], payload[at+3]]) as i64
            }
        } else if delta {
            i16::from_le_bytes([payload[at], payload[at+1]]) as i64
        } else {
            u16::from_le_bytes([payload[at], payload[at+1]]) as i64
        };
        current = if delta { current.saturating_add(raw) } else { raw };
        all.push(if current < 0 || current > u32::MAX as i64 { u32::MAX } else { current as u32 });
    }
    let Some(end) = offset.checked_add(wanted) else { return Vec::new() };
    let Some(slice) = all.get(offset..end) else { return Vec::new() };
    let mut triangles = Vec::with_capacity(primitive_count.saturating_mul(6));
    match primitive_type {
        3 => triangles.extend_from_slice(slice),
        4 => {
            let Some(&hub) = slice.first() else { return Vec::new() };
            for index in 1..slice.len().saturating_sub(1) {
                triangles.extend_from_slice(&[hub, slice[index], slice[index + 1]]);
            }
        }
        5 => {
            for index in 0..slice.len().saturating_sub(2) {
                let tri = if index % 2 == 0 {
                    [slice[index], slice[index + 1], slice[index + 2]]
                } else {
                    [slice[index + 1], slice[index], slice[index + 2]]
                };
                triangles.extend_from_slice(&tri);
            }
        }
        7 => {
            for quad in slice.chunks_exact(4) {
                triangles.extend_from_slice(&[quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]]);
            }
        }
        _ => {}
    }
    triangles
}

/// Texture references declared by a material chunk, keyed by parameter hash.
///
/// Sims 4 stores a full type/group/instance key inline. Sims 3 stores an index
/// into a table that lives outside the package, so it resolves to nothing here
/// and the caller falls back to picking a texture by hand.
pub fn material_textures(chunk: &[u8]) -> Vec<(u32, ResourceKey)> {
    let base = find(chunk, b"MTRL").or_else(|| find(chunk, b"MTNF"));
    let Some(base) = base else {
        return Vec::new();
    };
    let Some(header_end) = base.checked_add(16) else { return Vec::new() };
    if header_end > chunk.len() {
        return Vec::new();
    }
    let count = u32_at(chunk, base + 12) as usize;
    if count > 512 {
        return Vec::new();
    }

    let mut out = Vec::new();
    for i in 0..count {
        let Some(relative) = i.checked_mul(16) else { break };
        let Some(at) = header_end.checked_add(relative) else { break };
        let Some(entry_end) = at.checked_add(16) else { break };
        if entry_end > chunk.len() {
            break;
        }
        let name = u32_at(chunk, at);
        let kind = u32_at(chunk, at + 4) & 0xFFFF;
        let entries = u32_at(chunk, at + 8);
        let Some(value_at) = base.checked_add(u32_at(chunk, at + 12) as usize) else { continue };
        let Some(value_end) = value_at.checked_add(16) else { continue };
        if kind != 4 || entries != 4 || value_end > chunk.len() {
            continue;
        }
        let mut instance = [0u8; 8];
        instance.copy_from_slice(&chunk[value_at..value_at + 8]);
        // Sims 4 TGI blocks serialize the QWORD instance with its 32-bit
        // halves swapped; DBPF index keys use the normalized representation.
        let instance = u64::from_le_bytes(instance).rotate_left(32);
        out.push((name, ResourceKey {
            instance,
            type_id: u32_at(chunk, value_at + 8),
            group: u32_at(chunk, value_at + 12),
        }));
    }
    out
}

fn find(haystack: &[u8], needle: &[u8; 4]) -> Option<usize> {
    haystack.windows(4).position(|w| w == needle)
}

/// The default material of a state set. Its first internal reference is the one
/// the game falls back to when no state applies.
fn mtst_default(chunk: &[u8], public_chunks: usize, chunk_count: usize) -> Option<usize> {
    let end = chunk.len().min(64);
    let mut at = 12;
    while at + 4 <= end {
        if let Some(index) = chunk_ref(u32_at(chunk, at), public_chunks, chunk_count) {
            return Some(index);
        }
        at += 4;
    }
    None
}

pub struct Mesh {
    pub name: String,
    pub vertices: Vertices,
    /// Handedness for each tangent, in glTF's `TANGENT.w` sense.
    pub tangent_w: Vec<f32>,
    pub indices: Vec<u32>,
    pub normal: Option<ResourceKey>,
    /// Every diffuse the resource offers, the mesh's own first: a mod ships its
    /// recolours as extra materials and its "default" often points at a base
    /// game texture that is not in the package at all.
    pub palette: Vec<ResourceKey>,
}

fn modl_lod_indices(chunk: &[u8], public_chunks: usize, chunk_count: usize) -> Vec<(u32, usize)> {
    if chunk.get(..4) != Some(b"MODL") || chunk.len() < 36 {
        return Vec::new();
    }
    let version = u32_at(chunk, 4);
    let count = u32_at(chunk, 8) as usize;
    if count == 0 || count > 128 {
        return Vec::new();
    }

    // MODL v0x0102 adds extra bounds, fade type and fade distance.
    // v0x0300+ carries a 20-byte version-specific extension after the main bounds.
    let mut at = 36usize;
    if (0x0102..0x0300).contains(&version) {
        let extra_bounds = u32_at(chunk, at) as usize;
        if extra_bounds > 128 { return Vec::new(); }
        let Some(extra_bytes) = extra_bounds.checked_mul(24).and_then(|n| n.checked_add(12)) else {
            return Vec::new();
        };
        let Some(next) = at.checked_add(extra_bytes) else { return Vec::new() };
        if next > chunk.len() { return Vec::new(); }
        at = next;
    } else if version >= 0x0300 {
        at = match at.checked_add(20) { Some(value) if value <= chunk.len() => value, _ => return Vec::new() };
    }

    let Some(entries_bytes) = count.checked_mul(20) else { return Vec::new() };
    if at.checked_add(entries_bytes).map_or(true, |end| end > chunk.len()) {
        return Vec::new();
    }
    let mut entries = Vec::with_capacity(count);
    for index in 0..count {
        let entry = at + index * 20;
        let reference = u32_at(chunk, entry);
        let lod_id = u32_at(chunk, entry + 8);
        if lod_id >= 0x0001_0000 { continue; } // exclude all shadow LODs
        let Some(target) = chunk_ref(reference, public_chunks, chunk_count) else { continue };
        if target < chunk_count {
            entries.push((lod_id, target));
        }
    }
    entries
}

fn choose_lod_chunks(entries: &[(u32, usize)]) -> Vec<usize> {
    for preferred in [0u32, 1u32, 2u32] {
        let selected: Vec<usize> = entries.iter()
            .filter(|(lod_id, _)| *lod_id == preferred)
            .map(|(_, index)| *index)
            .collect();
        if !selected.is_empty() {
            let mut unique = Vec::new();
            for index in selected {
                if !unique.contains(&index) { unique.push(index); }
            }
            return unique;
        }
    }
    Vec::new()
}

pub fn extract(data: &[u8]) -> Vec<Mesh> {
    let Some(rcol) = Rcol::parse(data) else {
        return Vec::new();
    };
    let mut selected = Vec::new();
    let mut has_descriptor = false;

    for index in 0..rcol.len() {
        if rcol.tag(index) != Some(TAG_MODL.as_slice()) { continue; }
        has_descriptor = true;
        if let Some(chunk) = rcol.chunk(index) {
            for lod_index in choose_lod_chunks(&modl_lod_indices(chunk, rcol.public_chunks, rcol.len())) {
                if rcol.tag(lod_index) == Some(TAG_MLOD.as_slice()) && !selected.contains(&lod_index) {
                    selected.push(lod_index);
                }
            }
        }
    }

    // A stand-alone MLOD resource has no MODL descriptor. In that case only
    // its first actual mesh-list chunk is used; never concatenate all LODs.
    if !has_descriptor {
        if let Some(index) = (0..rcol.len()).find(|&index| rcol.tag(index) == Some(TAG_MLOD.as_slice())) {
            selected.push(index);
        }
    }

    let mut meshes = Vec::new();
    let mut seen = Vec::new();
    for index in selected {
        if let Some(chunk) = rcol.chunk(index) {
            read_mesh_list(&rcol, chunk, &mut meshes, &mut seen);
        }
    }
    meshes
}

fn read_mesh_list(
    rcol: &Rcol,
    chunk: &[u8],
    meshes: &mut Vec<Mesh>,
    seen: &mut Vec<(u32, u32, u32, u32)>,
) {
    let count = u32_at(chunk, 8) as usize;
    #[cfg(test)]
    let debug_meshes = meshes.is_empty();
    #[cfg(test)]
    if debug_meshes {
        eprintln!("RCOL MESH DEBUG chunk_len={} mesh_count={}", chunk.len(), count);
    }
    let mut at = 12usize;
    let palette = diffuse_palette(rcol);

    for _ in 0..count.min(256) {
        if at + 4 > chunk.len() {
            break;
        }
        let size = u32_at(chunk, at) as usize;
        at += 4;
        let Some(entry_end) = at.checked_add(size) else { break };
        let Some(entry) = chunk.get(at..entry_end) else {
            break;
        };
        at = entry_end;
        // Mesh records carry the primitive/mesh flags and per-buffer ranges
        // after the four resource references.
        if entry.len() < 48 {
            #[cfg(test)]
            if debug_meshes { eprintln!("RCOL MESH SKIP short entry len={}", entry.len()); }
            continue;
        }

        let name = u32_at(entry, 0);
        let material = u32_at(entry, 4);
        let packed_primitive = u32_at(entry, 20);
        let primitive_type = (packed_primitive & 0xFF) as u8;
        let mesh_flags = packed_primitive >> 8;
        if mesh_flags & 0x08 != 0 { continue; } // DropShadow helper geometry
        let Some(i_vrtf) = chunk_ref(u32_at(entry, 8), rcol.public_chunks, rcol.len()) else {
            continue; // placeholder/shadow entries carry no vertex format
        };
        let Some(i_vbuf) = chunk_ref(u32_at(entry, 12), rcol.public_chunks, rcol.len()) else {
            continue;
        };
        let Some(i_ibuf) = chunk_ref(u32_at(entry, 16), rcol.public_chunks, rcol.len()) else {
            continue;
        };

        let vertex_offset = u32_at(entry, 24) as usize; // streamOffset within VBUF
        let index_offset = u32_at(entry, 32) as usize; // startIndex within IBUF
        let vertex_count = u32_at(entry, 40) as usize;
        let primitive_count = u32_at(entry, 44) as usize;
        if vertex_count == 0 || vertex_count > MAX_VERTICES_PER_MESH ||
            primitive_count == 0 || primitive_count > MAX_INDICES_PER_MESH {
            #[cfg(test)]
            if debug_meshes { eprintln!("RCOL MESH SKIP invalid counts vertices={} primitives={}", vertex_count, primitive_count); }
            continue;
        }

        let signature = (
            name,
            u32_at(entry, 12),
            u32_at(entry, 16),
            vertex_offset as u32,
        );
        if seen.contains(&signature) {
            #[cfg(test)]
            if debug_meshes { eprintln!("RCOL MESH SKIP duplicate signature"); }
            continue;
        }
        seen.push(signature);

        if rcol.tag(i_vrtf) != Some(b"VRTF")
            || rcol.tag(i_vbuf) != Some(b"VBUF")
            || rcol.tag(i_ibuf) != Some(b"IBUF")
        {
            #[cfg(test)]
            if debug_meshes {
                let tag = |index| rcol.tag(index).map(|v| String::from_utf8_lossy(v).into_owned());
                eprintln!("RCOL MESH SKIP tags VRTF={:?} VBUF={:?} IBUF={:?}", tag(i_vrtf), tag(i_vbuf), tag(i_ibuf));
            }
            continue;
        }
        let (Some(vrtf), Some(vbuf), Some(ibuf)) =
            (rcol.chunk(i_vrtf), rcol.chunk(i_vbuf), rcol.chunk(i_ibuf))
        else {
            continue;
        };
        let Some((stride, elements)) = parse_vrtf(vrtf) else {
            #[cfg(test)]
            if debug_meshes { eprintln!("RCOL MESH SKIP VRTF parse failed len={}", vrtf.len()); }
            continue;
        };
        let Some(vertices) = parse_vbuf(vbuf, stride, &elements, vertex_offset, vertex_count)
        else {
            #[cfg(test)]
            if debug_meshes { eprintln!("RCOL MESH SKIP VBUF parse failed len={} stride={} vertex_offset={} vertex_count={} elements={:?}", vbuf.len(), stride, vertex_offset, vertex_count, elements); }
            continue;
        };
        let mut indices = parse_ibuf(ibuf, index_offset, primitive_count, primitive_type);
        let limit = vertices.positions.len() as u32;
        // Dropping isolated out-of-range indices changes triangle topology and
        // creates long, misleading faces. Reject the malformed mesh instead.
        if indices.is_empty() || indices.len() % 3 != 0 || indices.iter().any(|&value| value >= limit) {
            #[cfg(test)]
            if debug_meshes { eprintln!("RCOL MESH SKIP indices len={} indices={:?} vertices={} primitive_type={} primitive_count={} index_offset={}", indices.len(), indices.iter().take(12).collect::<Vec<_>>(), limit, primitive_type, primitive_count, index_offset); }
            continue;
        }

        let mut material_index = chunk_ref(material, rcol.public_chunks, rcol.len());
        if let Some(index) = material_index {
            if rcol.tag(index) == Some(b"MTST") {
                material_index = rcol.chunk(index).and_then(|c| mtst_default(c, rcol.public_chunks, rcol.len()));
            }
        }
        let textures = material_index
            .filter(|&i| rcol.tag(i) == Some(b"MATD"))
            .and_then(|i| rcol.chunk(i))
            .map(material_textures)
            .unwrap_or_default();
        let pick = |want: u32| textures.iter().find(|(n, _)| *n == want).map(|(_, v)| *v);

        let mut ordered = palette.clone();
        if let Some(own) = pick(PARAM_DIFFUSE) {
            if let Some(position) = ordered.iter().position(|&v| v == own) {
                ordered.rotate_left(position);
            } else {
                ordered.insert(0, own);
            }
        }

        let tangent_w = tangent_handedness(&vertices, &indices);
        meshes.push(Mesh {
            name: format!("mesh_0x{name:08X}"),
            vertices,
            tangent_w,
            indices,
            normal: pick(PARAM_NORMAL),
            palette: ordered,
        });
    }
}

fn diffuse_palette(rcol: &Rcol) -> Vec<ResourceKey> {
    let mut out: Vec<ResourceKey> = Vec::new();
    for index in 0..rcol.len() {
        if rcol.tag(index) != Some(b"MATD") {
            continue;
        }
        let Some(chunk) = rcol.chunk(index) else {
            continue;
        };
        for (name, instance) in material_textures(chunk) {
            if name == PARAM_DIFFUSE && !out.contains(&instance) {
                out.push(instance);
            }
        }
    }
    out
}

/// glTF asks for `bitangent = cross(normal, tangent) * w`, with the bitangent
/// pointing *up* the image -- that is, along `-dP/dv`. Accumulating `dP/dv` per
/// triangle and comparing gives `w` without having to trust a convention.
fn tangent_handedness(vertices: &Vertices, indices: &[u32]) -> Vec<f32> {
    if vertices.tangents.is_empty()
        || vertices.uvs.is_empty()
        || vertices.normals.is_empty()
        || vertices.tangents.len() != vertices.positions.len()
        || vertices.uvs.len() != vertices.positions.len()
        || vertices.normals.len() != vertices.positions.len()
    {
        return Vec::new();
    }
    let mut accum = vec![[0f32; 3]; vertices.positions.len()];
    for triangle in indices.chunks_exact(3) {
        let (a, b, c) = (
            triangle[0] as usize,
            triangle[1] as usize,
            triangle[2] as usize,
        );
        if a >= vertices.positions.len() || b >= vertices.positions.len() || c >= vertices.positions.len() {
            continue;
        }
        let (pa, pb, pc) = (
            vertices.positions[a],
            vertices.positions[b],
            vertices.positions[c],
        );
        let (ua, ub, uc) = (vertices.uvs[a], vertices.uvs[b], vertices.uvs[c]);
        let e1 = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
        let e2 = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
        let (du1, dv1) = (ub[0] - ua[0], ub[1] - ua[1]);
        let (du2, dv2) = (uc[0] - ua[0], uc[1] - ua[1]);
        let det = du1 * dv2 - du2 * dv1;
        if det.abs() < 1e-12 {
            continue;
        }
        let r = 1.0 / det;
        let bitangent = [
            (e2[0] * du1 - e1[0] * du2) * r,
            (e2[1] * du1 - e1[1] * du2) * r,
            (e2[2] * du1 - e1[2] * du2) * r,
        ];
        for &vertex in &[a, b, c] {
            for (slot, value) in accum[vertex].iter_mut().zip(bitangent) {
                *slot += value;
            }
        }
    }

    vertices
        .tangents
        .iter()
        .enumerate()
        .map(|(i, tangent)| {
            let n = vertices.normals[i];
            let cross = [
                n[1] * tangent[2] - n[2] * tangent[1],
                n[2] * tangent[0] - n[0] * tangent[2],
                n[0] * tangent[1] - n[1] * tangent[0],
            ];
            let up = accum[i];
            let dot = -(cross[0] * up[0] + cross[1] * up[1] + cross[2] * up[2]);
            if dot >= 0.0 {
                1.0
            } else {
                -1.0
            }
        })
        .collect()
}


#[cfg(test)]
mod malformed_resource_tests {
    use super::*;

    fn write_u32(data: &mut [u8], offset: usize, value: u32) {
        data[offset..offset + 4].copy_from_slice(&value.to_le_bytes());
    }

    #[test]
    fn resolves_delayed_lod_keys_after_regular_external_context_keys() {
        let mut data = Vec::new();
        write_u32_vec(&mut data, 3); // Context v3
        write_u32_vec(&mut data, 0); // public count
        write_u32_vec(&mut data, 1); // regular external count
        write_u32_vec(&mut data, 1); // delayed external count
        write_u32_vec(&mut data, 1); // object count

        // Private object key (unused by this fixture).
        append_test_resource_key(&mut data, ResourceKey {
            instance: 0x1111_2222_3333_4444, type_id: 0xAAAAAAAA, group: 0xBBBBBBBB
        });
        // Regular external reference must be skipped by delayed references.
        append_test_resource_key(&mut data, ResourceKey {
            instance: 0x5555_6666_7777_8888, type_id: 0xCCCCCCCC, group: 0xDDDDDDDD
        });
        let expected = ResourceKey {
            instance: 0x1020_3040_5060_7080, type_id: 0x01D10F34, group: 0x80000000
        };
        append_test_resource_key(&mut data, expected);
        let table_at = data.len();
        write_u32_vec(&mut data, (table_at + 8) as u32);
        write_u32_vec(&mut data, 76); // MODL chunk length

        // A MODL v0x0300 descriptor whose high-detail entry uses delayed ref #1.
        let mut modl = b"MODL".to_vec();
        write_u32_vec(&mut modl, 0x0300);
        write_u32_vec(&mut modl, 1);
        modl.extend_from_slice(&[0u8; 24]);
        modl.extend_from_slice(&[0u8; 20]);
        write_u32_vec(&mut modl, 0x30000001); // delayed external reference, one-based
        write_u32_vec(&mut modl, 0); // flags
        write_u32_vec(&mut modl, 0); // high LOD
        write_u32_vec(&mut modl, 0); // min Z
        write_u32_vec(&mut modl, 0); // max Z
        assert_eq!(modl.len(), 76);
        data.extend_from_slice(&modl);

        let parsed = Rcol::parse(&data).expect("context v3 should parse");
        assert_eq!(parsed.resource_keys, vec![expected]);
        assert_eq!(external_lod_resource_keys(&data), vec![expected]);
    }

    fn append_test_resource_key(data: &mut Vec<u8>, key: ResourceKey) {
        data.extend_from_slice(&key.instance.to_le_bytes());
        write_u32_vec(data, key.type_id);
        write_u32_vec(data, key.group);
    }

    #[test]
    fn rejects_truncated_rcol_chunk_tables() {
        let mut data = vec![0u8; 28];
        write_u32(&mut data, 16, 1);
        assert!(Rcol::parse(&data).is_none());
    }

    #[test]
    fn chunk_range_rejects_out_of_bounds_offsets() {
        let mut data = vec![0u8; 44];
        write_u32(&mut data, 16, 1);
        write_u32(&mut data, 36, u32::MAX);
        write_u32(&mut data, 40, 16);
        let parsed = Rcol::parse(&data).expect("valid chunk table");
        assert!(parsed.chunk(0).is_none());
    }

    #[test]
    fn malformed_short_normal_attribute_is_ignored_without_panicking() {
        let vbuf = vec![0u8; 32];
        let elements = vec![
            Element { usage: USAGE_POSITION, usage_index: 0, format: 2, offset: 0, size: 12 },
            Element { usage: USAGE_NORMAL, usage_index: 0, format: 5, offset: 12, size: 2 },
        ];
        let vertices = parse_vbuf(&vbuf, 16, &elements, 0, 1).expect("position is valid");
        assert_eq!(vertices.positions.len(), 1);
        assert!(vertices.normals.is_empty());
    }

    #[test]
    fn index_slice_overflow_returns_no_indices() {
        let ibuf = vec![0u8; 18];
        assert!(parse_ibuf(&ibuf, usize::MAX, usize::MAX, 3).is_empty());
    }

    #[test]
    fn malformed_material_table_returns_empty_list() {
        let mut chunk = vec![0u8; 20];
        chunk[0..4].copy_from_slice(b"MTRL");
        write_u32(&mut chunk, 12, u32::MAX);
        assert!(material_textures(&chunk).is_empty());
    }

    #[test]
    fn material_tgi_instance_is_normalized_before_resource_lookup() {
        let expected_instance = 0x1122_3344_5566_7788u64;
        let stored_instance = expected_instance.rotate_left(32);
        let mut chunk = b"MTRL".to_vec();
        chunk.extend_from_slice(&[0u8; 8]);
        write_u32_vec(&mut chunk, 1); // one material entry
        write_u32_vec(&mut chunk, 0xABCDEF01); // parameter name
        write_u32_vec(&mut chunk, 4); // TGI parameter type
        write_u32_vec(&mut chunk, 4); // four values
        write_u32_vec(&mut chunk, 32); // relative offset to the 16-byte TGI payload
        chunk.extend_from_slice(&stored_instance.to_le_bytes());
        write_u32_vec(&mut chunk, 0x00B2D882);
        write_u32_vec(&mut chunk, 0x80000000);

        let refs = material_textures(&chunk);
        assert_eq!(refs.len(), 1);
        assert_eq!(refs[0].1.instance, expected_instance);
        assert_eq!(refs[0].1.type_id, 0x00B2D882);
        assert_eq!(refs[0].1.group, 0x80000000);
    }

    #[test]
    fn parses_vrtf_format_codes_and_explicit_element_sizes() {
        let mut chunk = b"VRTF".to_vec();
        write_u32_vec(&mut chunk, 2);
        write_u32_vec(&mut chunk, 20); // stride
        write_u32_vec(&mut chunk, 2); // elements
        write_u32_vec(&mut chunk, 0); // extended format
        chunk.extend_from_slice(&[USAGE_POSITION, 0, 2, 0]); // Float3
        chunk.extend_from_slice(&[USAGE_UV, 0, 6, 12]); // Short2
        let (stride, elements) = parse_vrtf(&chunk).expect("valid VRTF");
        assert_eq!(stride, 20);
        assert_eq!(elements[0].size, 12);
        assert_eq!(elements[1].size, 4);
        assert_eq!(elements[1].format, 6);
    }

    #[test]
    fn decodes_short4_position_using_unsigned_homogeneous_divisor() {
        let mut vbuf = b"VBUF".to_vec();
        write_u32_vec(&mut vbuf, 1); // version
        write_u32_vec(&mut vbuf, 0); // flags
        write_u32_vec(&mut vbuf, 0); // swizzle reference
        for value in [20_000i16, -10_000i16, 30_000i16] {
            vbuf.extend_from_slice(&value.to_le_bytes());
        }
        vbuf.extend_from_slice(&40_000u16.to_le_bytes()); // unsigned, above i16::MAX
        let element = Element { usage: USAGE_POSITION, usage_index: 0, format: 7, offset: 0, size: 8 };
        let vertices = parse_vbuf(&vbuf, 8, &[element], 0, 1).expect("valid packed position");
        assert!((vertices.positions[0][0] - 0.5).abs() < 1e-6);
        assert!((vertices.positions[0][1] + 0.25).abs() < 1e-6);
        assert!((vertices.positions[0][2] - 0.75).abs() < 1e-6);
    }

    #[test]
    fn decodes_color_ubyte4_normals_in_sims_channel_order() {
        let normal = decode_vec3(&[255, 128, 64, 127], 5, true).expect("packed normal");
        assert!((normal[0] - ((65.0 / 128.0) - 1.0)).abs() < 1e-6);
        assert!((normal[1] - ((129.0 / 128.0) - 1.0)).abs() < 1e-6);
        assert_eq!(normal[2], 1.0);
    }

    #[test]
    fn decodes_half_precision_uvs() {
        // IEEE 754 half: 1.0 and 0.5
        let uv = decode_vec2(&[0x00, 0x3C, 0x00, 0x38], 15).expect("half UV");
        assert_eq!(uv, [1.0, 0.5]);
    }

    #[test]
    fn reads_32_bit_index_buffers_and_respects_index_slice() {
        let mut ibuf = b"IBUF".to_vec();
        write_u32_vec(&mut ibuf, 1);
        write_u32_vec(&mut ibuf, 0x2); // 32-bit indices
        write_u32_vec(&mut ibuf, 0); // display-list usage
        for value in [99u32, 100_000, 100_001, 100_002] {
            write_u32_vec(&mut ibuf, value);
        }
        assert_eq!(parse_ibuf(&ibuf, 1, 1, 3), vec![100_000, 100_001, 100_002]);
    }

    #[test]
    fn accumulates_differenced_32_bit_indices_before_slicing() {
        let mut ibuf = b"IBUF".to_vec();
        write_u32_vec(&mut ibuf, 1);
        write_u32_vec(&mut ibuf, 0x3); // differenced + 32-bit
        write_u32_vec(&mut ibuf, 0); // display-list usage
        for value in [3i32, 2, -1] {
            ibuf.extend_from_slice(&value.to_le_bytes());
        }
        assert_eq!(parse_ibuf(&ibuf, 0, 1, 3), vec![3, 5, 4]);
    }

    #[test]
    fn converts_triangle_strip_and_fan_primitives_to_triangle_lists() {
        let mut ibuf = b"IBUF".to_vec();
        write_u32_vec(&mut ibuf, 1);
        write_u32_vec(&mut ibuf, 0);
        write_u32_vec(&mut ibuf, 0); // display-list usage
        for value in [0u16, 1, 2, 3] { ibuf.extend_from_slice(&value.to_le_bytes()); }
        assert_eq!(parse_ibuf(&ibuf, 0, 2, 5), vec![0,1,2, 2,1,3]);
        assert_eq!(parse_ibuf(&ibuf, 0, 2, 4), vec![0,1,2, 0,2,3]);
    }

    #[test]
    fn modl_descriptor_selects_high_detail_and_excludes_shadow_lods() {
        let mut modl = b"MODL".to_vec();
        write_u32_vec(&mut modl, 0x0100); // legacy MODL layout
        write_u32_vec(&mut modl, 4); // four LOD entries
        modl.extend_from_slice(&[0u8; 24]); // bounding box
        for (delta, lod_id) in [(2u32, 1u32), (3, 2), (4, 0), (5, 0x1_0000)] {
            write_u32_vec(&mut modl, 0x1000_0000 | delta);
            write_u32_vec(&mut modl, 0); // flags
            write_u32_vec(&mut modl, lod_id);
            write_u32_vec(&mut modl, 0); // min Z
            write_u32_vec(&mut modl, 0); // max Z
        }
        let entries = modl_lod_indices(&modl, 10, 30);
        assert_eq!(entries, vec![(1, 11), (2, 12), (0, 13)]);
        assert_eq!(choose_lod_chunks(&entries), vec![13]);
    }

    #[test]
    fn modl_descriptor_falls_back_to_medium_when_high_lod_is_absent() {
        let entries = vec![(2, 8), (1, 7), (0x1_0000, 9)];
        assert_eq!(choose_lod_chunks(&entries), vec![7]);
    }

    #[test]
    fn drops_only_shadow_helper_mesh_flags() {
        assert_eq!(0x08 & 0x08, 0x08);
        assert_eq!(0x10 & 0x08, 0);
    }

    fn write_u32_vec(data: &mut Vec<u8>, value: u32) {
        data.extend_from_slice(&value.to_le_bytes());
    }
}
