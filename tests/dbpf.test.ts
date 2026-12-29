import { describe, expect, it } from 'vitest';
import { scanDbpfPackage } from '../src/game/dbpf';

function makePackage(options: { flags?: number; constantType?: number; type?: number } = {}): ArrayBuffer {
  const flags = options.flags ?? 0;
  const type = options.type ?? 0x01d10f34;
  const constantType = options.constantType ?? type;
  const constantBytes = (flags & 1) !== 0 ? 4 : 0;
  const entryBytes = 16 - constantBytes + 16;
  const indexSize = 4 + constantBytes + entryBytes;
  const dataOffset = 96;
  const indexOffset = dataOffset + 4;
  const buffer = new ArrayBuffer(indexOffset + indexSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  bytes.set([0x44, 0x42, 0x50, 0x46], 0);
  view.setUint32(4, 2, true);
  view.setUint32(8, 1, true);
  view.setUint32(36, 1, true);
  view.setUint32(44, indexSize, true);
  view.setBigUint64(64, BigInt(indexOffset), true);
  bytes.set([1, 2, 3, 4], dataOffset);

  let cursor = indexOffset;
  view.setUint32(cursor, flags, true);
  cursor += 4;
  if ((flags & 1) !== 0) {
    view.setUint32(cursor, constantType, true);
    cursor += 4;
  }
  if ((flags & 2) !== 0) {
    view.setUint32(cursor, 0x80000000, true);
    cursor += 4;
  }
  if ((flags & 4) !== 0) {
    view.setUint32(cursor, 0, true);
    cursor += 4;
  }

  if ((flags & 1) === 0) { view.setUint32(cursor, type, true); cursor += 4; }
  if ((flags & 2) === 0) { view.setUint32(cursor, 0x80000000, true); cursor += 4; }
  if ((flags & 4) === 0) { view.setUint32(cursor, 0, true); cursor += 4; }
  view.setUint32(cursor, 0x12345678, true); cursor += 4;
  view.setUint32(cursor, dataOffset, true); cursor += 4;
  view.setUint32(cursor, 4, true); cursor += 4;
  view.setUint32(cursor, 4, true); cursor += 4;
  view.setUint16(cursor, 0, true); cursor += 2;
  view.setUint16(cursor, 0, true);
  return buffer;
}

describe('DBPF package inventory', () => {
  it('reads a Sims 4 MLOD resource without decompressing its payload', () => {
    const result = scanDbpfPackage(makePackage(), 'fixture.package');
    expect(result.fileName).toBe('fixture.package');
    expect(result.formatVersion).toBe('2.1');
    expect(result.resourceCount).toBe(1);
    expect(result.meshResourceCount).toBe(1);
    expect(result.resources[0].kind).toBe('MLOD · malha 3D');
    expect(result.resources[0].compressedSize).toBe(4);
  });

  it('reads index fields hoisted as constants', () => {
    const result = scanDbpfPackage(makePackage({ flags: 1 }));
    expect(result.resources[0].type).toBe(0x01d10f34);
  });

  it('rejects files without a DBPF signature', () => {
    expect(() => scanDbpfPackage(new ArrayBuffer(96))).toThrow('Assinatura inválida');
  });

  it('rejects a truncated index', () => {
    const buffer = makePackage();
    const view = new DataView(buffer);
    view.setUint32(44, 0xffffffff, true);
    expect(() => scanDbpfPackage(buffer)).toThrow('Índice DBPF fora dos limites');
  });

  it('rejects unsupported DBPF v1 explicitly', () => {
    const buffer = makePackage();
    new DataView(buffer).setUint32(4, 1, true);
    expect(() => scanDbpfPackage(buffer)).toThrow('versão 1');
  });
});
