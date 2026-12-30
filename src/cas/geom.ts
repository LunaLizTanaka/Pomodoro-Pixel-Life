export interface ParsedGeom {
  positions: Float32Array;
  normals: Float32Array | null;
  uvs: Float32Array | null;
  indices: Uint16Array | Uint32Array;
  vertexCount: number;
  triangleCount: number;
  boneHashes: number[];
  assignments: Uint8Array | null;
  weights: Float32Array | null;
}

class GeomReader {
  private readonly view: DataView;
  private offset = 0;

  constructor(buffer: ArrayBuffer) {
    this.view = new DataView(buffer);
  }

  get position(): number { return this.offset; }
  get length(): number { return this.view.byteLength; }

  ensure(bytes: number): void {
    if (!Number.isSafeInteger(bytes) || bytes < 0 || this.offset + bytes > this.view.byteLength) {
      throw new Error('O recurso GEOM está truncado ou contém offsets inválidos.');
    }
  }

  skip(bytes: number): void {
    this.ensure(bytes);
    this.offset += bytes;
  }

  u32(): number {
    this.ensure(4);
    const value = this.view.getUint32(this.offset, true);
    this.offset += 4;
    return value;
  }

  i16(): number {
    this.ensure(2);
    const value = this.view.getInt16(this.offset, true);
    this.offset += 2;
    return value;
  }

  f32(): number {
    this.ensure(4);
    const value = this.view.getFloat32(this.offset, true);
    this.offset += 4;
    if (!Number.isFinite(value)) throw new Error('O GEOM contém um valor numérico inválido.');
    return value;
  }

  bytes(count: number): Uint8Array {
    this.ensure(count);
    const result = new Uint8Array(this.view.buffer, this.offset, count).slice();
    this.offset += count;
    return result;
  }
}

/**
 * Reads the public, community-documented RCOL/GEOM layout used by TS3 meshes.
 * The data layout was independently implemented for this browser reader;
 * Blender Sims 3 GEOM Tools is cited as a format/attribute reference.
 */
export function parseGeomResource(buffer: ArrayBuffer): ParsedGeom {
  if (buffer.byteLength < 64 || buffer.byteLength > 16 * 1024 * 1024) {
    throw new Error('Tamanho do recurso GEOM fora do limite de pré-visualização.');
  }
  const reader = new GeomReader(buffer);

  // RCOL wrapper: name/version header, internal/external TGI lists and chunk offsets.
  reader.skip(12);
  const externalCount = reader.u32();
  const internalCount = reader.u32();
  if (externalCount > 4096 || internalCount > 4096) {
    throw new Error('O GEOM possui listas RCOL maiores que o limite suportado.');
  }
  reader.skip(internalCount * 16);
  reader.skip(externalCount * 16);
  reader.skip(internalCount * 8);

  // GEOM chunk header and optional shader parameters.
  reader.skip(16);
  const embeddedId = reader.u32();
  if (embeddedId !== 0) {
    reader.skip(16);
    const shaderCount = reader.u32();
    if (shaderCount > 4096) throw new Error('O GEOM possui parâmetros de shader demais.');

    const parameters: Array<{ type: number; size: number }> = [];
    for (let i = 0; i < shaderCount; i += 1) {
      reader.u32(); // shader parameter hash
      const type = reader.u32();
      const size = reader.u32();
      reader.skip(4);
      parameters.push({ type, size });
    }
    for (const parameter of parameters) {
      if (parameter.size > 16384) throw new Error('Parâmetro de shader excede o limite.');
      if (parameter.type === 1 || parameter.type === 2) {
        reader.skip(parameter.size * 4);
      } else if (parameter.type === 4) {
        if (parameter.size === 4) reader.skip(16);
        else if (parameter.size === 5) reader.skip(20);
        else reader.skip(parameter.size * 4);
      } else {
        throw new Error('Tipo de parâmetro de shader GEOM ainda não suportado: ' + parameter.type);
      }
    }
  }

  reader.u32(); // merge group
  reader.u32(); // sort order
  const vertexCount = reader.u32();
  const elementCount = reader.u32();
  if (vertexCount < 3 || vertexCount > 250_000) {
    throw new Error('Quantidade de vértices fora do limite de prévia.');
  }
  if (elementCount < 1 || elementCount > 32) {
    throw new Error('Layout de atributos GEOM inválido ou não suportado.');
  }

  const dataTypes: number[] = [];
  for (let i = 0; i < elementCount; i += 1) {
    dataTypes.push(reader.u32());
    reader.skip(5);
  }
  if (!dataTypes.includes(1)) {
    throw new Error('O GEOM não possui atributo de posição.');
  }

  const positions = new Float32Array(vertexCount * 3);
  const hasNormals = dataTypes.includes(2);
  const hasUvs = dataTypes.includes(3);
  const hasAssignments = dataTypes.includes(4);
  const hasWeights = dataTypes.includes(5);
  const normals = hasNormals ? new Float32Array(vertexCount * 3) : null;
  const uvs = hasUvs ? new Float32Array(vertexCount * 2) : null;
  const assignments = hasAssignments ? new Uint8Array(vertexCount * 4) : null;
  const weights = hasWeights ? new Float32Array(vertexCount * 4) : null;

  const firstUvDescriptor = dataTypes.indexOf(3);
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    for (const [descriptorIndex, dataType] of dataTypes.entries()) {
      if (dataType === 1) {
        const offset = vertex * 3;
        positions[offset] = reader.f32();
        positions[offset + 1] = reader.f32();
        positions[offset + 2] = reader.f32();
      } else if (dataType === 2) {
        const offset = vertex * 3;
        normals![offset] = reader.f32();
        normals![offset + 1] = reader.f32();
        normals![offset + 2] = reader.f32();
      } else if (dataType === 3) {
        const offset = vertex * 2;
        const u = reader.f32();
        const v = reader.f32();
        if (descriptorIndex === firstUvDescriptor && uvs && offset < uvs.length) {
          uvs[offset] = u;
          uvs[offset + 1] = 1 - v;
        }
      } else if (dataType === 4) {
        assignments!.set(reader.bytes(4), vertex * 4);
      } else if (dataType === 5) {
        const offset = vertex * 4;
        for (let i = 0; i < 4; i += 1) weights![offset + i] = reader.f32();
      } else if (dataType === 6) {
        reader.skip(12); // tangent
      } else if (dataType === 7) {
        reader.skip(4); // vertex tag/color data
      } else if (dataType === 10) {
        reader.skip(4); // vertex ID
      } else {
        throw new Error('Atributo GEOM não suportado: ' + dataType);
      }
    }
  }

  // Triangle-list index buffer.
  reader.skip(5);
  const facePointCount = reader.u32();
  if (facePointCount < 3 || facePointCount > 1_500_000 || facePointCount % 3 !== 0) {
    throw new Error('Índice de faces GEOM inválido.');
  }
  const rawIndices = new Array<number>(facePointCount);
  for (let i = 0; i < facePointCount; i += 1) {
    const index = reader.i16();
    if (index < 0 || index >= vertexCount) {
      throw new Error('O GEOM contém um índice de vértice fora dos limites.');
    }
    rawIndices[i] = index;
  }
  const indices = vertexCount > 65535 ? new Uint32Array(rawIndices) : new Uint16Array(rawIndices);

  // Skin controller, bone hashes and trailing TGI keys. They are retained as
  // metadata now; the later CAS stage will resolve them against the base rig.
  reader.u32(); // skin controller index
  const boneCount = reader.u32();
  if (boneCount > 512) throw new Error('O GEOM declara ossos demais.');
  const boneHashes: number[] = [];
  for (let i = 0; i < boneCount; i += 1) boneHashes.push(reader.u32());
  const tgiCount = reader.u32();
  if (tgiCount > 4096) throw new Error('O GEOM declara referências TGI demais.');
  reader.skip(tgiCount * 16);

  return {
    positions,
    normals,
    uvs,
    indices,
    vertexCount,
    triangleCount: facePointCount / 3,
    boneHashes,
    assignments,
    weights
  };
}
