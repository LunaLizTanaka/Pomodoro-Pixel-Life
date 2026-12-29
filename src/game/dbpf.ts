/**
 * Defensive DBPF v2 index reader for browser-side Sims 3/4 package inventory.
 *
 * This first stage deliberately reads metadata only: it does not inflate
 * resources or claim to convert meshes. Heavy decoding belongs in a worker
 * and will be added only after this index reader is validated.
 */

export interface DbpfResourceSummary {
  type: number;
  typeHex: string;
  kind: string;
  group: number;
  instance: string;
  offset: number;
  compressedSize: number;
  decompressedSize: number;
  compression: number;
  compressionName: string;
}

export interface DbpfPackageSummary {
  fileName: string;
  formatVersion: string;
  resourceCount: number;
  resources: DbpfResourceSummary[];
  resourceTypes: Array<{ kind: string; count: number }>;
  meshResourceCount: number;
  textureResourceCount: number;
  truncated: boolean;
}

const HEADER_SIZE = 96;
const MAX_RESOURCES = 1_000_000;
const MAX_DISPLAY_RESOURCES = 500;
const TYPE_IMG = 0x00b2d882;
const TYPE_MODL = 0x01661233;
const TYPE_MLOD = 0x01d10f34;

const KIND_NAMES = new Map<number, string>([
  [TYPE_IMG, 'IMG · textura'],
  [TYPE_MODL, 'MODL · descritor de modelo'],
  [TYPE_MLOD, 'MLOD · malha 3D'],
  [0x0341e2a1, 'RIG · rig'],
  [0x033a1435, 'CASP · peça CAS'],
  [0x015a1849, 'GEOM · geometria'],
  [0x01d0e75d, 'RSLT · recurso']
]);

function readU16(view: DataView, offset: number, limit: number): number {
  if (offset < 0 || offset + 2 > limit) throw new Error('Índice DBPF truncado.');
  return view.getUint16(offset, true);
}

function readU32(view: DataView, offset: number, limit: number): number {
  if (offset < 0 || offset + 4 > limit) throw new Error('Índice DBPF truncado.');
  return view.getUint32(offset, true);
}

function readU64AsSafeNumber(view: DataView, offset: number, limit: number): number {
  if (offset < 0 || offset + 8 > limit) throw new Error('Cabeçalho DBPF truncado.');
  const value = view.getBigUint64(offset, true);
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Offset DBPF excede o limite seguro do navegador.');
  return Number(value);
}

function compressionLabel(marker: number): string {
  switch (marker) {
    case 0x0000: return 'Sem compressão';
    case 0x5a42: return 'Zlib';
    case 0xffff: return 'RefPack';
    case 0xfffe: return 'RefPack stream';
    default: return 'Marcador desconhecido';
  }
}

function hex(value: number, width = 8): string {
  return '0x' + value.toString(16).toUpperCase().padStart(width, '0');
}

/**
 * Reads the DBPF v2 header and index. Resource payloads are bounds-checked but
 * intentionally not decompressed or copied into memory.
 */
export function scanDbpfPackage(
  buffer: ArrayBuffer,
  fileName = 'arquivo.package'
): DbpfPackageSummary {
  if (buffer.byteLength < HEADER_SIZE) throw new Error('Arquivo pequeno demais para ser um pacote DBPF.');
  const bytes = new Uint8Array(buffer, 0, 4);
  if (bytes[0] !== 0x44 || bytes[1] !== 0x42 || bytes[2] !== 0x50 || bytes[3] !== 0x46) {
    throw new Error('Assinatura inválida: o arquivo não começa com DBPF.');
  }

  const view = new DataView(buffer);
  const major = readU32(view, 4, buffer.byteLength);
  const minor = readU32(view, 8, buffer.byteLength);
  if (major !== 2) {
    if (major === 1) throw new Error('DBPF versão 1 (The Sims 2) ainda não é suportado por este leitor inicial.');
    throw new Error('Versão DBPF não suportada: ' + major + '.' + minor + '.');
  }

  const entryCount = readU32(view, 36, buffer.byteLength);
  const indexSize = readU32(view, 44, buffer.byteLength);
  let indexOffset = readU64AsSafeNumber(view, 64, buffer.byteLength);
  if (indexOffset === 0) indexOffset = readU32(view, 40, buffer.byteLength);

  if (entryCount > MAX_RESOURCES) throw new Error('O índice declara recursos demais para uma leitura segura.');
  if (indexSize < 4 || indexOffset > buffer.byteLength || indexSize > buffer.byteLength - indexOffset) {
    throw new Error('Índice DBPF fora dos limites do arquivo.');
  }

  const indexEnd = indexOffset + indexSize;
  const flags = readU32(view, indexOffset, indexEnd);
  let cursor = indexOffset + 4;
  const constants: Array<number | undefined> = [undefined, undefined, undefined];

  for (const [bit, slot] of [[0x1, 0], [0x2, 1], [0x4, 2]] as const) {
    if ((flags & bit) !== 0) {
      constants[slot] = readU32(view, cursor, indexEnd);
      cursor += 4;
    }
  }

  const resources: DbpfResourceSummary[] = [];
  const typeCounts = new Map<string, number>();
  let meshResourceCount = 0;
  let textureResourceCount = 0;

  for (let index = 0; index < entryCount; index += 1) {
    const fields = [0, 1, 2].map(slot => {
      const constant = constants[slot];
      if (constant !== undefined) return constant;
      const value = readU32(view, cursor, indexEnd);
      cursor += 4;
      return value;
    });
    const instanceLow = readU32(view, cursor, indexEnd);
    cursor += 4;

    const offset = readU32(view, cursor, indexEnd);
    const sizeField = readU32(view, cursor + 4, indexEnd);
    const decompressedSize = readU32(view, cursor + 8, indexEnd);
    const compression = readU16(view, cursor + 12, indexEnd);
    // The last two bytes are reserved/unknown in this index entry.
    readU16(view, cursor + 14, indexEnd);
    cursor += 16;

    const compressedSize = sizeField & 0x7fffffff;
    if (offset > buffer.byteLength || compressedSize > buffer.byteLength - offset) {
      throw new Error('Um recurso do índice aponta para fora do arquivo (entrada ' + index + ').');
    }

    const type = fields[0];
    const kind = KIND_NAMES.get(type) ?? 'Recurso desconhecido';
    typeCounts.set(kind, (typeCounts.get(kind) ?? 0) + 1);
    if (type === TYPE_MODL || type === TYPE_MLOD) meshResourceCount += 1;
    if (type === TYPE_IMG) textureResourceCount += 1;

    if (resources.length < MAX_DISPLAY_RESOURCES) {
      const instance = (BigInt(fields[2]) << 32n) | BigInt(instanceLow);
      resources.push({
        type,
        typeHex: hex(type),
        kind,
        group: fields[1],
        instance: '0x' + instance.toString(16).toUpperCase().padStart(16, '0'),
        offset,
        compressedSize,
        decompressedSize,
        compression,
        compressionName: compressionLabel(compression)
      });
    }
  }

  if (cursor > indexEnd) throw new Error('As entradas ultrapassam o tamanho declarado do índice DBPF.');

  return {
    fileName,
    formatVersion: major + '.' + minor,
    resourceCount: entryCount,
    resources,
    resourceTypes: [...typeCounts.entries()]
      .map(([kind, count]) => ({ kind, count }))
      .sort((a, b) => b.count - a.count),
    meshResourceCount,
    textureResourceCount,
    truncated: entryCount > resources.length
  };
}
