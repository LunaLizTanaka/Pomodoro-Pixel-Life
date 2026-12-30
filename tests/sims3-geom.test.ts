import { describe, expect, it } from 'vitest';
import { parseGeomResource } from '../src/cas/geom';

function makeGeomResource(indices: number[] = [0, 1, 2]): ArrayBuffer {
  const bytes: number[] = [];
  const pushZeros = (count: number) => { for (let i = 0; i < count; i += 1) bytes.push(0); };
  const u16 = (value: number) => {
    bytes.push(value & 0xff, (value >>> 8) & 0xff);
  };
  const u32 = (value: number) => {
    bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
  };
  const f32 = (value: number) => {
    const buffer = new ArrayBuffer(4);
    new DataView(buffer).setFloat32(0, value, true);
    bytes.push(...new Uint8Array(buffer));
  };

  pushZeros(12); // RCOL header
  u32(0); // external chunks
  u32(0); // internal chunks
  pushZeros(16); // chunk header
  u32(0); // embedded shader ID
  u32(0); // merge group
  u32(0); // sort order
  u32(3); // vertices
  u32(3); // element descriptors
  for (const type of [1, 2, 3]) {
    u32(type);
    pushZeros(5);
  }

  const vertices = [
    { position: [0, 0, 0], normal: [0, 0, 1], uv: [0, 0] },
    { position: [1, 0, 0], normal: [0, 0, 1], uv: [1, 0] },
    { position: [0, 1, 0], normal: [0, 0, 1], uv: [0, 1] }
  ];
  for (const vertex of vertices) {
    for (const value of vertex.position) f32(value);
    for (const value of vertex.normal) f32(value);
    for (const value of vertex.uv) f32(value);
  }

  pushZeros(5); // face group header
  u32(indices.length);
  for (const index of indices) u16(index);
  u32(0); // skin controller index
  u32(0); // bones
  u32(0); // trailing TGI entries

  return new Uint8Array(bytes).buffer;
}

describe('Sims 3 GEOM parser', () => {
  it('parses vertex positions, normals, UVs and triangle indices', () => {
    const geometry = parseGeomResource(makeGeomResource());
    expect(geometry.vertexCount).toBe(3);
    expect(geometry.triangleCount).toBe(1);
    expect(Array.from(geometry.positions)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    expect(Array.from(geometry.normals ?? [])).toEqual([0, 0, 1, 0, 0, 1, 0, 0, 1]);
    expect(Array.from(geometry.uvs ?? [])).toEqual([0, 1, 1, 1, 0, 0]);
    expect(Array.from(geometry.indices)).toEqual([0, 1, 2]);
  });

  it('rejects a face index outside the vertex array', () => {
    expect(() => parseGeomResource(makeGeomResource([0, 1, 9]))).toThrow(/fora dos limites/);
  });

  it('rejects truncated GEOM chunks', () => {
    const buffer = makeGeomResource().slice(0, 40);
    expect(() => parseGeomResource(buffer)).toThrow(/truncado/);
  });
});
