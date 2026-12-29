import { scanDbpfPackage, type DbpfPackageSummary } from './dbpf';
import { database, type CcLibraryAssetRecord } from './database';
import { normalizeCcAssetManifest, getManifestAnchor } from './cc-metadata';

const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_ENTRY_BYTES = 50 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED = 180 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 200;
const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

export interface CcPackageSummary extends DbpfPackageSummary {
  sourceId: string;
  sourceFileName: string;
}

export interface CcScanResult {
  summaries: CcPackageSummary[];
  errors: Array<{ fileName: string; message: string }>;
}

export interface CcScanProgress {
  fileName: string;
  index: number;
  total: number;
}

function u16(view: DataView, offset: number): number {
  if (offset < 0 || offset + 2 > view.byteLength) throw new Error('Estrutura ZIP truncada.');
  return view.getUint16(offset, true);
}

function u32(view: DataView, offset: number): number {
  if (offset < 0 || offset + 4 > view.byteLength) throw new Error('Estrutura ZIP truncada.');
  return view.getUint32(offset, true);
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function findEndOfCentralDirectory(view: DataView): number {
  // EOCD is followed by a comment of at most 65,535 bytes. A signature-like
  // sequence may also occur inside that comment, so accept only a candidate
  // whose declared comment ends exactly at the end of the archive.
  const min = Math.max(0, view.byteLength - 65_557);
  for (let offset = view.byteLength - 22; offset >= min; offset -= 1) {
    if (u32(view, offset) !== EOCD_SIGNATURE) continue;
    const commentLength = u16(view, offset + 20);
    if (offset + 22 + commentLength === view.byteLength) return offset;
  }
  throw new Error('O arquivo não contém um diretório central ZIP válido.');
}

function bytesEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.byteLength !== right.byteLength) return false;
  for (let index = 0; index < left.byteLength; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

async function inflateRaw(data: ArrayBuffer): Promise<ArrayBuffer> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Este navegador não oferece descompressão ZIP compatível. Atualize o Chrome e tente novamente.');
  }
  try {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).arrayBuffer();
  } catch {
    throw new Error('Não foi possível descomprimir um item ZIP (método deflate).');
  }
}

function decodeZipEntryName(
  archive: ArrayBuffer,
  nameStart: number,
  nameLength: number,
  nameEnd: number,
  extraLength: number,
  flags: number
): string {
  const originalBytes = new Uint8Array(archive, nameStart, nameLength);
  const archiveView = new DataView(archive);
  const extraEnd = nameEnd + extraLength;

  // Info-ZIP Unicode Path extra field (0x7075) takes precedence when its CRC
  // matches the raw entry name. This preserves UTF-8 names in legacy ZIPs.
  let extraCursor = nameEnd;
  while (extraCursor + 4 <= extraEnd) {
    const id = u16(archiveView, extraCursor);
    const fieldLength = u16(archiveView, extraCursor + 2);
    const valueStart = extraCursor + 4;
    const valueEnd = valueStart + fieldLength;
    if (valueEnd > extraEnd) break;
    if (id === 0x7075 && fieldLength >= 5 && new Uint8Array(archive, valueStart, 1)[0] === 1) {
      const expectedNameCrc = u32(archiveView, valueStart + 1);
      if (crc32(originalBytes) === expectedNameCrc) {
        try {
          return new TextDecoder('utf-8', { fatal: true }).decode(
            new Uint8Array(archive, valueStart + 5, fieldLength - 5)
          );
        } catch {
          // Invalid Unicode Path field: fall through to the legacy filename.
        }
      }
    }
    extraCursor = valueEnd;
  }

  if ((flags & 0x0800) !== 0) {
    return new TextDecoder('utf-8', { fatal: true }).decode(originalBytes);
  }

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(originalBytes);
  } catch {
    // Chinese creator archives commonly use the Windows GBK code page when
    // the ZIP UTF-8 flag is not set.
    try {
      return new TextDecoder('gbk').decode(originalBytes);
    } catch {
      return new TextDecoder('windows-1252').decode(originalBytes);
    }
  }
}

async function* iterateZipPackages(
  file: File,
  selectedEntryIndex?: number
): AsyncGenerator<{ name: string; data: ArrayBuffer; entryIndex: number }> {
  if (file.size > MAX_ARCHIVE_BYTES) throw new Error('ZIP maior que o limite de 100 MB.');
  const archive = await file.arrayBuffer();
  const view = new DataView(archive);
  const eocd = findEndOfCentralDirectory(view);
  const disk = u16(view, eocd + 4);
  const centralDisk = u16(view, eocd + 6);
  const entriesOnDisk = u16(view, eocd + 8);
  const entryCount = u16(view, eocd + 10);
  const centralSize = u32(view, eocd + 12);
  const centralOffset = u32(view, eocd + 16);

  if (disk !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount) {
    throw new Error('ZIP dividido em vários volumes não é suportado.');
  }
  if (entryCount === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff) {
    throw new Error('ZIP64 ainda não é suportado.');
  }
  if (entryCount > MAX_ZIP_ENTRIES) throw new Error('O ZIP contém arquivos demais para uma importação segura.');
  if (centralOffset > eocd || centralSize > eocd - centralOffset) {
    throw new Error('Diretório central ZIP fora dos limites do arquivo.');
  }
  const centralEnd = centralOffset + centralSize;

  let cursor = centralOffset;
  let totalUncompressed = 0;

  for (let index = 0; index < entryCount; index += 1) {
    if (cursor < centralOffset || cursor + 46 > centralEnd ||
        u32(view, cursor) !== CENTRAL_SIGNATURE) {
      throw new Error('Entrada inválida no diretório central ZIP.');
    }
    const flags = u16(view, cursor + 8);
    const method = u16(view, cursor + 10);
    const expectedCrc = u32(view, cursor + 16);
    const compressedSize = u32(view, cursor + 20);
    const uncompressedSize = u32(view, cursor + 24);
    const nameLength = u16(view, cursor + 28);
    const extraLength = u16(view, cursor + 30);
    const commentLength = u16(view, cursor + 32);
    const diskStart = u16(view, cursor + 34);
    const localOffset = u32(view, cursor + 42);
    if (diskStart !== 0) throw new Error('Entrada ZIP distribuída em outro volume não é suportada.');
    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLength;
    const next = nameEnd + extraLength + commentLength;
    if (next > centralEnd || nameEnd > view.byteLength) {
      throw new Error('Nome ou metadados de uma entrada ZIP estão fora dos limites.');
    }
    const name = decodeZipEntryName(archive, nameStart, nameLength, nameEnd, extraLength, flags);
    cursor = next;

    if (!name.toLowerCase().endsWith('.package')) continue;
    if (selectedEntryIndex !== undefined && selectedEntryIndex !== index) continue;
    if ((flags & 1) !== 0) {
      throw new Error('O ZIP contém um .package criptografado; arquivos protegidos por senha não são suportados.');
    }
    if (uncompressedSize > MAX_ENTRY_BYTES) throw new Error('O pacote ' + name + ' excede 50 MB descompactado.');
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_TOTAL_UNCOMPRESSED) throw new Error('O conteúdo descompactado do ZIP excede 180 MB.');
    if (compressedSize === 0 && uncompressedSize > 0) throw new Error('Tamanho compactado inválido em ' + name + '.');
    if (compressedSize > 0 && uncompressedSize / compressedSize > 250) {
      throw new Error('A taxa de expansão do pacote ' + name + ' excede o limite de segurança.');
    }

    if (localOffset > centralOffset || localOffset + 30 > centralOffset ||
        u32(view, localOffset) !== LOCAL_SIGNATURE) {
      throw new Error('Cabeçalho local ZIP inválido em ' + name + '.');
    }
    const localFlags = u16(view, localOffset + 6);
    const localMethod = u16(view, localOffset + 8);
    const localCrc = u32(view, localOffset + 14);
    const localCompressedSize = u32(view, localOffset + 18);
    const localUncompressedSize = u32(view, localOffset + 22);
    const localNameLength = u16(view, localOffset + 26);
    const localExtraLength = u16(view, localOffset + 28);
    const localNameStart = localOffset + 30;
    const localNameEnd = localNameStart + localNameLength;
    const dataOffset = localNameEnd + localExtraLength;
    if (dataOffset > centralOffset || localNameEnd > centralOffset ||
        localExtraLength > centralOffset - localNameEnd) {
      throw new Error('Cabeçalho local ou metadados fora dos limites em ' + name + '.');
    }

    const centralNameBytes = new Uint8Array(archive, nameStart, nameLength);
    const localNameBytes = new Uint8Array(archive, localNameStart, localNameLength);
    if (!bytesEqual(centralNameBytes, localNameBytes)) {
      throw new Error('O nome no cabeçalho local não corresponde ao diretório central em ' + name + '.');
    }
    if (localFlags !== flags || localMethod !== method) {
      throw new Error('Os metadados do cabeçalho local não correspondem ao diretório central em ' + name + '.');
    }
    // Bit 3 means CRC and sizes are stored in a data descriptor after the
    // compressed payload; in that case the local values may legitimately be 0.
    if ((flags & 0x0008) === 0 &&
        (localCrc !== expectedCrc || localCompressedSize !== compressedSize || localUncompressedSize !== uncompressedSize)) {
      throw new Error('Tamanhos ou CRC do cabeçalho local não correspondem ao diretório central em ' + name + '.');
    }
    if (compressedSize > centralOffset - dataOffset) {
      throw new Error('Dados ZIP fora dos limites em ' + name + '.');
    }

    const compressed = archive.slice(dataOffset, dataOffset + compressedSize);
    let data: ArrayBuffer;
    if (method === 0) data = compressed;
    else if (method === 8) data = await inflateRaw(compressed);
    else throw new Error('Método de compactação ZIP não suportado (' + method + ') em ' + name + '.');

    if (data.byteLength !== uncompressedSize) throw new Error('Tamanho descompactado não confere em ' + name + '.');
    if (crc32(new Uint8Array(data)) !== expectedCrc) throw new Error('Verificação CRC falhou em ' + name + '.');
    yield { name, data, entryIndex: index };
  }
}

/** Inventories standalone .package files and package entries inside .zip files. */
export async function scanCcFiles(
  files: FileList | File[],
  onProgress: (progress: CcScanProgress) => void = () => undefined,
  registerSource: (sourceId: string, file: File, entryIndex?: number, packageName?: string) => void = () => undefined
): Promise<CcScanResult> {
  const summaries: CcPackageSummary[] = [];
  const errors: Array<{ fileName: string; message: string }> = [];

  const fileList = Array.from(files);
  for (const [fileIndex, file] of fileList.entries()) {
    onProgress({ fileName: file.name, index: fileIndex + 1, total: fileList.length });
    try {
      if (file.size > MAX_ARCHIVE_BYTES) throw new Error('Arquivo maior que o limite de 100 MB.');
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.package')) {
        const result = scanDbpfPackage(await file.arrayBuffer(), file.name);
        const sourceId = 'file-' + fileIndex;
        registerSource(sourceId, file, undefined, file.name);
        summaries.push({ ...result, sourceId, sourceFileName: file.name });
      } else if (lower.endsWith('.zip')) {
        let packageCount = 0;
        for await (const entry of iterateZipPackages(file)) {
          packageCount += 1;
          try {
            const result = scanDbpfPackage(entry.data, entry.name);
            const sourceId = 'file-' + fileIndex + '-entry-' + entry.entryIndex;
            registerSource(sourceId, file, entry.entryIndex, entry.name);
            summaries.push({ ...result, sourceId, sourceFileName: file.name });
          } catch (error) {
            errors.push({ fileName: entry.name, message: error instanceof Error ? error.message : 'Falha ao ler pacote.' });
          }
        }
        if (packageCount === 0) throw new Error('Nenhum arquivo .package foi encontrado neste ZIP.');
      } else {
        throw new Error('Formato não suportado. Selecione .package ou .zip.');
      }
    } catch (error) {
      errors.push({ fileName: file.name, message: error instanceof Error ? error.message : 'Falha ao importar arquivo.' });
    }
  }

  return { summaries, errors };
}

/** Reopens just one selected package after inventory, without retaining all ZIP payloads. */
export async function readCcPackageBytes(file: File, entryIndex?: number): Promise<ArrayBuffer> {
  if (file.name.toLowerCase().endsWith('.package')) {
    if (entryIndex !== undefined) throw new Error('Referência de entrada ZIP inválida para um .package individual.');
    if (file.size > MAX_ENTRY_BYTES) throw new Error('O pacote excede 50 MB.');
    return file.arrayBuffer();
  }
  if (!file.name.toLowerCase().endsWith('.zip') || entryIndex === undefined) {
    throw new Error('Não foi possível localizar o pacote original selecionado.');
  }
  for await (const entry of iterateZipPackages(file, entryIndex)) {
    return entry.data;
  }
  throw new Error('Não foi possível reabrir o item .package selecionado dentro do ZIP.');
}

type CcWorkerResponse =
  | { type: 'progress'; fileName: string; index: number; total: number }
  | { type: 'complete'; result: CcScanResult }
  | { type: 'converted'; sourceId: string; fileName: string; packageName: string; assets: Array<{ name: string; glb: ArrayBuffer; manifest: string }> }
  | { type: 'conversion-failure'; sourceId: string; message: string }
  | { type: 'failure'; message: string };

function saveDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function appendDownloadButton(container: HTMLElement, asset: CcLibraryAssetRecord): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cc-download-button';
  button.textContent = 'Baixar GLB';
  button.addEventListener('click', () => saveDownload(asset.glb, asset.name + '.glb'));
  container.append(button);
}

const thumbnailJobs = new WeakMap<HTMLImageElement, () => void>();
let thumbnailObserver: IntersectionObserver | null = null;

function observeAssetThumbnail(thumbnail: HTMLImageElement, card: HTMLElement, blob: Blob): void {
  const generate = (): void => {
    if (!card.isConnected || thumbnail.dataset.generated === 'true') return;
    thumbnail.dataset.generated = 'true';
    thumbnail.dataset.pending = 'true';
    void import('./cc-preview').then(module => module.createCcThumbnail(blob))
      .then(src => {
        if (!card.isConnected) return;
        thumbnail.src = src;
        thumbnail.dataset.pending = 'false';
      })
      .catch(() => {
        thumbnail.alt = 'Prévia indisponível';
        thumbnail.dataset.pending = 'false';
      });
  };

  if (typeof IntersectionObserver === 'undefined') {
    generate();
    return;
  }
  thumbnailJobs.set(thumbnail, generate);
  thumbnailObserver ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const image = entry.target as HTMLImageElement;
      thumbnailObserver?.unobserve(image);
      thumbnailJobs.get(image)?.();
    }
  }, { rootMargin: '140px' });
  thumbnailObserver.observe(thumbnail);
}

function getCatalogCategory(record: CcLibraryAssetRecord): string {
  const value = (record.name + ' ' + record.sourceFileName + ' ' + record.sourcePackageName)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/bed|cama|pillow|travesseiro|nightstand|bedside|colchao|wardrobe|closet/.test(value)) return 'bedroom';
  if (/sofa|couch|living|coffee table|mesa de centro|armchair|poltrona|television|tv stand/.test(value)) return 'living';
  if (/kitchen|cozinha|fridge|refrigerator|stove|oven|microwave|geladeira|fogao|pia/.test(value)) return 'kitchen';
  if (/bath|bathroom|shower|toilet|sink|towel|banheiro|chuveiro|vaso|toalha/.test(value)) return 'bathroom';
  return 'decor';
}

function applySavedCatalogFilters(root: HTMLElement): void {
  const search = document.getElementById('build-catalog-search');
  const query = search instanceof HTMLInputElement
    ? search.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    : '';
  const active = document.querySelector<HTMLButtonElement>('[data-catalog-filter][aria-pressed="true"]');
  const category = active?.dataset.catalogFilter || 'all';
  const cards = Array.from(root.querySelectorAll<HTMLElement>('.cc-saved-asset'));
  let visible = 0;
  for (const card of cards) {
    const matchesCategory = category === 'all' || card.dataset.catalogCategory === category;
    const matchesQuery = !query || (card.dataset.catalogSearch || '').includes(query);
    card.hidden = !(matchesCategory && matchesQuery);
    if (!card.hidden) visible += 1;
  }
  const count = document.getElementById('build-catalog-count');
  if (count) count.textContent = cards.length
    ? visible + ' de ' + cards.length + ' modelo(s)'
    : 'Nenhum modelo salvo';
}

function renderSavedAsset(record: CcLibraryAssetRecord, target: HTMLElement): void {
  const card = document.createElement('article');
  card.className = 'cc-result-item cc-saved-asset';
  card.dataset.catalogCategory = getCatalogCategory(record);
  card.dataset.catalogSearch = (record.name + ' ' + record.sourceFileName + ' ' + record.sourcePackageName)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const layout = document.createElement('div'); layout.className = 'cc-asset-layout';
  const thumbnail = document.createElement('img'); thumbnail.className = 'cc-asset-thumbnail';
  thumbnail.alt = 'Imagem de ' + record.name;
  thumbnail.loading = 'lazy';
  thumbnail.decoding = 'async';
  observeAssetThumbnail(thumbnail, card, record.glb);
  const content = document.createElement('div'); content.className = 'cc-asset-content';
  const title = document.createElement('strong');
  title.textContent = record.name;
  const detail = document.createElement('small');
  detail.textContent = 'GLB local · ' + getManifestAnchor(record.manifest).toUpperCase() + ' · ' + (record.glbSize / (1024 * 1024)).toFixed(2) + ' MB · ' +
    new Date(record.createdAt).toLocaleDateString('pt-BR');
  const preview = document.createElement('button');
  preview.type = 'button';
  preview.className = 'cc-preview-button';
  preview.textContent = 'Expandir modelo 3D';
  preview.addEventListener('click', () => {
    preview.disabled = true;
    void import('./cc-preview')
      .then(module => module.openCcPreview(record.glb, record.name))
      .catch(error => {
        const message = error instanceof Error ? error.message : 'Erro ao abrir prévia 3D.';
        detail.textContent = message;
      })
      .finally(() => { preview.disabled = false; });
  });
  const place = document.createElement('button');
  place.type = 'button';
  place.className = 'cc-place-button';
  place.textContent = 'Colocar no cômodo';
  place.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('ppl:place-cc-asset', {
      detail: { assetId: record.id, name: record.name }
    }));
  });
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'cc-delete-button';
  remove.textContent = 'Excluir da biblioteca';
  remove.addEventListener('click', () => {
    const confirmed = window.confirm(
      'Excluir permanentemente "' + record.name + '" da Biblioteca de CC?\\n\\n' +
      'O arquivo GLB salvo neste navegador será apagado. Se o móvel estiver em um cômodo, ' +
      'todas as cópias colocadas também serão removidas. Esta ação não pode ser desfeita.'
    );
    if (!confirmed) return;
    remove.disabled = true;
    remove.textContent = 'Excluindo…';
    void (async () => {
      let placementIds: string[] = [];
      await database.transaction('rw', database.ccAssets, database.world, async () => {
        const world = await database.world.get('main');
        placementIds = (world?.placedFurniture ?? [])
          .filter(item => item.assetId === record.id).map(item => item.id);
        if (world && placementIds.length) {
          await database.world.put({
            ...world,
            placedFurniture: (world.placedFurniture ?? []).filter(item => item.assetId !== record.id),
            updatedAt: Date.now()
          });
        }
        await database.ccAssets.delete(record.id);
      });
      window.dispatchEvent(new CustomEvent('ppl:delete-cc-asset', {
        detail: { assetId: record.id, placementIds }
      }));
      card.remove();
      if (!target.querySelector('.cc-saved-asset')) {
        const note = document.createElement('small');
        note.className = 'helper-text';
        note.textContent = 'Nenhum modelo convertido salvo na biblioteca.';
        target.append(note);
      }
    })().catch(error => {
      detail.textContent = 'Não foi possível excluir: ' +
        (error instanceof Error ? error.message : String(error));
      remove.disabled = false;
      remove.textContent = 'Excluir da biblioteca';
    });
  });
  content.append(title, detail, preview, place);
  appendDownloadButton(content, record);
  content.append(remove);
  layout.append(thumbnail, content); card.append(layout);
  target.append(card);
  applySavedCatalogFilters(target);
}

export function initializeCcLibrary(): void {
  const input = document.getElementById('cc-files-input');
  const status = document.getElementById('cc-import-status');
  const results = document.getElementById('cc-import-results');
  const saved = document.getElementById('cc-saved-assets');
  const cancel = document.getElementById('cc-cancel-import');
  if (!(input instanceof HTMLInputElement) || !status || !results || !saved || !(cancel instanceof HTMLButtonElement)) return;

  const catalogSearch = document.getElementById('build-catalog-search');
  catalogSearch?.addEventListener('input', () => applySavedCatalogFilters(saved));
  document.querySelectorAll<HTMLButtonElement>('[data-catalog-filter]').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll<HTMLButtonElement>('[data-catalog-filter]').forEach(item =>
        item.setAttribute('aria-pressed', String(item === button))
      );
      applySavedCatalogFilters(saved);
    });
  });

  let activeWorker: Worker | null = null;
  const pendingCards = new Map<string, HTMLElement>();
  const activeConversions = new Set<string>();
  const resetControls = (): void => {
    input.disabled = false;
    cancel.hidden = true;
    cancel.disabled = false;
    cancel.textContent = 'Cancelar importação';
  };

  void database.ccAssets.orderBy('createdAt').reverse().toArray()
    .then(records => {
      saved.replaceChildren();
      for (const record of records) renderSavedAsset(record, saved);
      applySavedCatalogFilters(saved);
    })
    .catch(() => {
      const note = document.createElement('small');
      note.className = 'helper-text';
      note.textContent = 'O armazenamento local de CC ainda não está disponível neste navegador.';
      saved.append(note);
    });

  cancel.addEventListener('click', () => {
    if (!activeWorker) return;
    activeWorker.terminate();
    activeWorker = null;
    activeConversions.clear();
    resetControls();
    input.value = '';
    status.textContent = 'Importação cancelada. Os arquivos originais não foram alterados.';
  });

  window.addEventListener('pagehide', () => {
    activeWorker?.terminate();
    activeWorker = null;
  }, { once: true });

  const startImport = (files: FileList | File[]): void => {
    activeWorker?.terminate();
    pendingCards.clear();
    activeConversions.clear();
    input.disabled = true;
    cancel.hidden = false;
    cancel.disabled = false;
    status.textContent = 'Iniciando processamento isolado…';
    results.replaceChildren();

    try {
      const worker = new Worker(new URL('./cc-import.worker.ts', import.meta.url), {
        type: 'module',
        name: 'pomodoro-cc-import'
      });
      activeWorker = worker;

      worker.addEventListener('message', (event: MessageEvent<CcWorkerResponse>) => {
        const message = event.data;
        if (message.type === 'progress') {
          status.textContent = 'Lendo ' + message.fileName + ' (' + message.index + '/' + message.total + ')…';
          return;
        }

        if (message.type === 'complete') {
          resetControls();
          input.value = '';
          const result = message.result;
          const summary = document.createElement('p');
          summary.className = 'cc-result-summary';
          summary.textContent = result.summaries.length + ' pacote(s) lido(s) · ' +
            result.summaries.reduce((sum, item) => sum + item.meshResourceCount, 0) + ' recursos MODL/MLOD · ' +
            result.summaries.reduce((sum, item) => sum + item.textureResourceCount, 0) + ' recursos IMG.';
          results.append(summary);

          for (const item of result.summaries) {
            const card = document.createElement('article');
            card.className = 'cc-result-item';
            const title = document.createElement('strong');
            title.textContent = item.fileName;
            const detail = document.createElement('small');
            detail.textContent = 'DBPF ' + item.formatVersion + ' · ' + item.resourceCount + ' recursos · ' +
              item.meshResourceCount + ' MODL/MLOD · ' + item.textureResourceCount + ' IMG';
            const convert = document.createElement('button');
            convert.type = 'button';
            convert.className = 'cc-convert-button';
            convert.textContent = 'Converter para GLB';
            convert.addEventListener('click', () => {
              if (!activeWorker) {
                status.textContent = 'A sessão de importação terminou. Selecione os arquivos novamente para converter.';
                return;
              }
              convert.disabled = true;
              convert.textContent = 'Convertendo…';
              activeConversions.add(item.sourceId);
              cancel.hidden = false;
              cancel.textContent = 'Cancelar processamento';
              status.textContent = 'Convertendo ' + item.fileName + ' em segundo plano…';
              activeWorker.postMessage({ type: 'convert', sourceId: item.sourceId });
            });
            card.append(title, detail, convert);
            results.append(card);
            pendingCards.set(item.sourceId, card);
          }

          for (const error of result.errors) {
            const card = document.createElement('article');
            card.className = 'cc-result-item cc-result-error';
            const title = document.createElement('strong');
            title.textContent = error.fileName;
            const detail = document.createElement('small');
            detail.textContent = error.message;
            card.append(title, detail);
            results.append(card);
          }

          status.textContent = result.summaries.length
            ? 'Inventário concluído. Escolha um pacote para converter. Os arquivos permanecem no navegador.'
            : 'Nenhum pacote pôde ser lido. Veja os erros abaixo.';
          return;
        }

        if (message.type === 'failure') {
          worker.terminate();
          if (activeWorker === worker) activeWorker = null;
          activeConversions.clear();
          resetControls();
          input.value = '';
          status.textContent = message.message;
          return;
        }

        if (message.type === 'conversion-failure') {
          activeConversions.delete(message.sourceId);
          if (activeConversions.size === 0) resetControls();
          const card = pendingCards.get(message.sourceId);
          const button = card?.querySelector<HTMLButtonElement>('.cc-convert-button');
          if (button) {
            button.disabled = false;
            button.textContent = 'Tentar converter novamente';
          }
          status.textContent = message.message;
          return;
        }

        if (message.type === 'converted') {
          activeConversions.delete(message.sourceId);
          if (activeConversions.size === 0) resetControls();
          void (async () => {
            const card = pendingCards.get(message.sourceId);
            const button = card?.querySelector<HTMLButtonElement>('.cc-convert-button');
            const packageStem = (message.packageName.split('/').pop() || 'sims-cc-package').replace(/\.package$/i, '');
            const created: CcLibraryAssetRecord[] = message.assets.map(asset => {
              const blob = new Blob([asset.glb], { type: 'model/gltf-binary' });
              return {
                id: crypto.randomUUID(),
                name: packageStem + ' · ' + asset.name,
                sourceFileName: message.fileName,
                sourcePackageName: message.packageName,
                createdAt: Date.now(),
                glb: blob,
                glbSize: blob.size,
                manifest: normalizeCcAssetManifest(
                  asset.manifest ? JSON.parse(asset.manifest) as unknown : undefined
                )
              };
            });
            try {
              await database.ccAssets.bulkPut(created);
              for (const record of created) renderSavedAsset(record, saved);
              if (button) {
                button.textContent = created.length + ' GLB(s) separado(s) salvo(s)';
                button.disabled = true;
              }
              status.textContent = created.length + ' modelo(s) separado(s) convertido(s) de ' +
                packageStem + ' e salvo(s) individualmente na Biblioteca de CC.';
            } catch {
              for (const record of created) if (card) appendDownloadButton(card, record);
              if (button) {
                button.textContent = created.length + ' GLB(s) convertido(s) · baixar';
                button.disabled = true;
              }
              status.textContent = 'A conversão gerou ' + created.length +
                ' GLB(s) separados, mas o navegador não conseguiu salvá-los na biblioteca local. Use os botões de download.';
            }
          })();
        }
      });

      worker.addEventListener('error', (event: ErrorEvent) => {
        worker.terminate();
        if (activeWorker === worker) activeWorker = null;
        activeConversions.clear();
        resetControls();
        input.value = '';
        status.textContent = 'Falha no processamento isolado: ' + (event.message || 'erro desconhecido do Worker.');
      });

      worker.postMessage({ type: 'scan', files: Array.from(files) });
    } catch (error) {
      activeWorker?.terminate();
      activeWorker = null;
      resetControls();
      status.textContent = error instanceof Error
        ? 'Não foi possível iniciar o Worker de importação: ' + error.message
        : 'Não foi possível iniciar o processamento em segundo plano.';
    }
  };

  input.addEventListener('change', () => {
    const files = input.files;
    if (files?.length) startImport(files);
  });

  // Static hosting cannot list a directory. The explicit manifest provides a
  // deterministic catalogue and keeps package files in their original folder.
  const catalogueButton = document.createElement('button');
  catalogueButton.type = 'button';
  catalogueButton.className = 'cc-convert-button';
  catalogueButton.textContent = 'Carregar CC do catálogo do projeto';
  catalogueButton.addEventListener('click', () => {
    catalogueButton.disabled = true;
    catalogueButton.textContent = 'Carregando pacotes…';
    status.textContent = 'Lendo o manifesto e baixando os pacotes CC do projeto…';
    void (async () => {
      try {
        const base = import.meta.env.BASE_URL + 'assets/furniture/custom-cc/';
        const response = await fetch(base + 'manifest.json', { cache: 'no-cache' });
        if (!response.ok) throw new Error('Manifesto do catálogo indisponível (HTTP ' + response.status + ').');
        const manifest = await response.json() as {
          version?: number;
          assets?: Array<{ id?: string; file?: string; type?: string }>;
        };
        if (manifest.version !== 1 || !Array.isArray(manifest.assets)) {
          throw new Error('Manifesto de CC inválido ou incompatível.');
        }
        const packageFiles: File[] = [];
        const seen = new Set<string>();
        for (const entry of manifest.assets) {
          if (entry.type !== 'package' || typeof entry.file !== 'string' ||
              !entry.file.toLowerCase().endsWith('.package') ||
              entry.file.includes('/') || entry.file.includes('\\') || entry.file.includes('..')) {
            throw new Error('Entrada inválida no manifesto do catálogo.');
          }
          if (seen.has(entry.file)) continue;
          seen.add(entry.file);
          const fileResponse = await fetch(base + encodeURIComponent(entry.file));
          if (!fileResponse.ok) {
            throw new Error('Não foi possível baixar ' + entry.file + ' (HTTP ' + fileResponse.status + ').');
          }
          const blob = await fileResponse.blob();
          if (blob.size === 0) throw new Error(entry.file + ' está vazio.');
          packageFiles.push(new File([blob], entry.file, { type: 'application/octet-stream' }));
        }
        if (packageFiles.length === 0) throw new Error('O catálogo não contém pacotes .package.');
        startImport(packageFiles);
      } catch (error) {
        status.textContent = error instanceof Error ? error.message : 'Falha ao carregar o catálogo CC.';
      } finally {
        catalogueButton.disabled = false;
        catalogueButton.textContent = 'Carregar CC do catálogo do projeto';
      }
    })();
  });
  input.insertAdjacentElement('afterend', catalogueButton);
}
