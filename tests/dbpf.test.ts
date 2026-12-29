import { describe, expect, it } from 'vitest';
import { scanDbpfPackage } from '../src/game/dbpf';
import { readCcPackageBytes, scanCcFiles } from '../src/game/cc-library';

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

function crc32ForTest(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeStoredZipBytes(
  nameBytes: Uint8Array,
  payload: ArrayBuffer,
  options: { flags?: number; centralExtra?: Uint8Array } = {}
): ArrayBuffer {
  const flags = options.flags ?? 0;
  const extra = options.centralExtra ?? new Uint8Array();
  const data = new Uint8Array(payload);
  const crc = crc32ForTest(data);
  const local = new Uint8Array(30 + nameBytes.length + data.length);
  const lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true);
  lv.setUint16(4, 20, true);
  lv.setUint16(6, flags, true);
  lv.setUint32(14, crc, true);
  lv.setUint32(18, data.length, true);
  lv.setUint32(22, data.length, true);
  lv.setUint16(26, nameBytes.length, true);
  local.set(nameBytes, 30);
  local.set(data, 30 + nameBytes.length);

  const central = new Uint8Array(46 + nameBytes.length + extra.length);
  const cv = new DataView(central.buffer);
  cv.setUint32(0, 0x02014b50, true);
  cv.setUint16(4, 20, true);
  cv.setUint16(6, 20, true);
  cv.setUint16(8, flags, true);
  cv.setUint32(16, crc, true);
  cv.setUint32(20, data.length, true);
  cv.setUint32(24, data.length, true);
  cv.setUint16(28, nameBytes.length, true);
  cv.setUint16(30, extra.length, true);
  central.set(nameBytes, 46);
  central.set(extra, 46 + nameBytes.length);

  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, 1, true);
  ev.setUint16(10, 1, true);
  ev.setUint32(12, central.length, true);
  ev.setUint32(16, local.length, true);

  const joined = new Uint8Array(local.length + central.length + end.length);
  joined.set(local, 0);
  joined.set(central, local.length);
  joined.set(end, local.length + central.length);
  return joined.buffer;
}

function makeStoredZip(name: string, payload: ArrayBuffer): ArrayBuffer {
  return makeStoredZipBytes(new TextEncoder().encode(name), payload, { flags: 0x0800 });
}

function makeUnicodePathExtra(rawName: Uint8Array, unicodeName: string): Uint8Array {
  const utf8 = new TextEncoder().encode(unicodeName);
  const value = new Uint8Array(5 + utf8.length);
  value[0] = 1;
  new DataView(value.buffer).setUint32(1, crc32ForTest(rawName), true);
  value.set(utf8, 5);
  const field = new Uint8Array(4 + value.length);
  const view = new DataView(field.buffer);
  view.setUint16(0, 0x7075, true);
  view.setUint16(2, value.length, true);
  field.set(value, 4);
  return field;
}

describe('ZIP package inventory', () => {
  it('reads a stored .package entry without extracting it to disk', async () => {
    const archive = makeStoredZip('Furniture/fixture.package', makePackage());
    const file = new File([archive], 'fixture.zip', { type: 'application/zip' });
    const progress: Array<{ fileName: string; index: number; total: number }> = [];
    const sources: Array<{ sourceId: string; entryIndex?: number; packageName?: string }> = [];
    const result = await scanCcFiles(
      [file],
      item => progress.push(item),
      (sourceId, _sourceFile, entryIndex, packageName) => sources.push({ sourceId, entryIndex, packageName })
    );
    expect(progress).toEqual([{ fileName: 'fixture.zip', index: 1, total: 1 }]);
    expect(result.errors).toHaveLength(0);
    expect(result.summaries).toHaveLength(1);
    expect(result.summaries[0].fileName).toBe('Furniture/fixture.package');
    expect(result.summaries[0].meshResourceCount).toBe(1);
    expect(sources).toEqual([{
      sourceId: 'file-0-entry-0',
      entryIndex: 0,
      packageName: 'Furniture/fixture.package'
    }]);

    const reopened = await readCcPackageBytes(file, 0);
    expect(scanDbpfPackage(reopened).resourceCount).toBe(1);
  });

  it('decodes legacy GBK names used by Chinese creator ZIPs', async () => {
    const prefix = new Uint8Array([0xc8, 0xfd, 0xc9, 0xab, 0xdd, 0xc0]);
    const suffix = new TextEncoder().encode('/fixture.package');
    const rawName = new Uint8Array(prefix.length + suffix.length);
    rawName.set(prefix, 0);
    rawName.set(suffix, prefix.length);
    const archive = makeStoredZipBytes(rawName, makePackage());
    const result = await scanCcFiles([new File([archive], 'legacy.zip')]);
    expect(result.errors).toHaveLength(0);
    expect(result.summaries[0].fileName).toBe('三色堇/fixture.package');
  });

  it('prefers a valid Info-ZIP Unicode Path extra field', async () => {
    const rawName = new TextEncoder().encode('old-name/fixture.package');
    const unicodeName = '三色堇/fixture.package';
    const extra = makeUnicodePathExtra(rawName, unicodeName);
    const archive = makeStoredZipBytes(rawName, makePackage(), { centralExtra: extra });
    const result = await scanCcFiles([new File([archive], 'unicode-path.zip')]);
    expect(result.errors).toHaveLength(0);
    expect(result.summaries[0].fileName).toBe(unicodeName);
  });

  it('reopens an individual .package without a ZIP entry index', async () => {
    const file = new File([makePackage()], 'loose.package');
    const bytes = await readCcPackageBytes(file);
    expect(scanDbpfPackage(bytes).resourceCount).toBe(1);
  });

  it('reports invalid ZIP files instead of treating them as packages', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'broken.zip');
    const result = await scanCcFiles([file]);
    expect(result.summaries).toHaveLength(0);
    expect(result.errors[0].fileName).toBe('broken.zip');
  });
});