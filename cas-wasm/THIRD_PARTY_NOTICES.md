# Notices for the Sims 3 CAS reader

## Sims-3-Tools

- Project: https://github.com/czM000/Sims-3-Tools
- Author: czM000
- License: MIT
- The in-memory DBPF index and RefPack reader in this directory are an adaptation of the repository's `src/dbpf.rs` package-reading and decompression logic.
- Original license text is preserved in `LICENSE.Sims-3-Tools`.

The external project is a Sims 3 package extractor, not a CAS 3D renderer. Its preview feature finds embedded PNG thumbnails; this CAS Studio adds a browser-facing inventory and keeps later GEOM/CASP parsing as a separate milestone.

## Repositories used as technical references (not copied into this module)

- S3PI / Sims 3 Package Interface: https://github.com/marcos4503/sims3-package-interface — GPL-3.0. Used as a reference for CASP/resource relationships; no S3PI source files are included in this module.
- Blender Sims 3 GEOM Tools: https://github.com/SmugTomato/blender-sims3-geom — GPL-3.0. Used as a reference for GEOM vertex attributes, UVs, normals, bone assignments and morph handling; no Blender addon source files are included.
- Delphy's CAS Texture Unitool: https://modthesims.info/download.php?t=364926 — desktop CAS authoring/preview reference, not a web dependency.

Player-provided packages and any meshes, textures, thumbnails or other assets extracted from them are not bundled in this repository.
