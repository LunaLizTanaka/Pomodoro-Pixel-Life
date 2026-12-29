mod dbpf;
mod glb;
mod rcol;
mod texture;
mod convert;
mod metadata;

use wasm_bindgen::prelude::*;
use js_sys::{Array, Object, Reflect, Uint8Array};

#[wasm_bindgen]
pub fn inspect_package(input: &[u8]) -> Result<String, JsValue> {
    convert::inspect(input).map_err(|message| JsValue::from_str(&message))
}

#[wasm_bindgen]
pub fn convert_package(input: &[u8]) -> Result<Vec<u8>, JsValue> {
    convert::convert(input).map_err(|message| JsValue::from_str(&message))
}

#[wasm_bindgen]
pub fn convert_package_assets(input: &[u8]) -> Result<Array, JsValue> {
    let assets = convert::convert_assets(input).map_err(|message| JsValue::from_str(&message))?;
    let output = Array::new();
    for (name, bytes) in assets {
        let item = Object::new();
        let data = Uint8Array::from(bytes.as_slice());
        Reflect::set(&item, &JsValue::from_str("name"), &JsValue::from_str(&name))?;
        Reflect::set(&item, &JsValue::from_str("glb"), &data)?;
        output.push(&item);
    }
    Ok(output)
}

#[wasm_bindgen]
pub fn convert_package_assets_with_metadata(input: &[u8]) -> Result<Array, JsValue> {
    let assets = convert::convert_assets_with_metadata(input)
        .map_err(|message| JsValue::from_str(&message))?;
    let output = Array::new();
    for (name, bytes, manifest) in assets {
        let item = Object::new();
        let data = Uint8Array::from(bytes.as_slice());
        let manifest_json = serde_json::to_string(&manifest)
            .map_err(|error| JsValue::from_str(&error.to_string()))?;
        Reflect::set(&item, &JsValue::from_str("name"), &JsValue::from_str(&name))?;
        Reflect::set(&item, &JsValue::from_str("glb"), &data)?;
        Reflect::set(&item, &JsValue::from_str("manifest"), &JsValue::from_str(&manifest_json))?;
        output.push(&item);
    }
    Ok(output)
}

#[cfg(test)]
mod tests {
    use super::dbpf;

    fn empty_sims4_package() -> Vec<u8> {
        let mut bytes = vec![0u8; 100];
        bytes[0..4].copy_from_slice(b"DBPF");
        bytes[4..8].copy_from_slice(&2u32.to_le_bytes());
        bytes[8..12].copy_from_slice(&1u32.to_le_bytes());
        bytes[36..40].copy_from_slice(&0u32.to_le_bytes());
        bytes[40..44].copy_from_slice(&96u32.to_le_bytes());
        bytes[44..48].copy_from_slice(&4u32.to_le_bytes());
        bytes[64..72].copy_from_slice(&96u64.to_le_bytes());
        bytes[96..100].copy_from_slice(&0u32.to_le_bytes());
        bytes
    }

    #[test]
    fn reads_empty_sims4_dbpf_container() {
        let package = dbpf::read(&empty_sims4_package()).expect("valid DBPF");
        assert_eq!(package.game(), "Sims 4");
        assert!(package.resources.is_empty());
    }

    #[test]
    fn rejects_invalid_dbpf_signature() {
        let mut bytes = empty_sims4_package();
        bytes[0] = 0;
        assert!(dbpf::read(&bytes).is_err());
    }
}
