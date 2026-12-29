import { scanDbpfPackage, type DbpfPackageSummary } from './dbpf';

const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_ENTRY_BYTES = 50 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED = 180 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 200;
const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

export interface CcScanResult {
  summaries: DbpfPackageSummary[];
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
  const min = Math.max(0, view.byteLength - 65_557);
  for (let offset = view.byteLength - 22; offset >= min; offset -= 1) {
    if (u32(view, offset) === EOCD_SIGNATURE) return offset;
  }
  throw new Error('O arquivo não contém um diretório central ZIP válido.');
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

async function readZipPackages(file: File): Promise<Array<{ name: string; data: ArrayBuffer }>> {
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
  if (centralOffset > archive.byteLength || centralSize > archive.byteLength - centralOffset) {
    throw new Error('Diretório central ZIP fora dos limites do arquivo.');
  }

  const decoder = new TextDecoder('utf-8');
  const results: Array<{ name: string; data: ArrayBuffer }> = [];
  let cursor = centralOffset;
  let totalUncompressed = 0;

  for (let index = 0; index < entryCount; index += 1) {
    if (u32(view, cursor) !== CENTRAL_SIGNATURE) throw new Error('Entrada inválida no diretório central ZIP.');
    const flags = u16(view, cursor + 8);
    const method = u16(view, cursor + 10);
    const expectedCrc = u32(view, cursor + 16);
    const compressedSize = u32(view, cursor + 20);
    const uncompressedSize = u32(view, cursor + 24);
    const nameLength = u16(view, cursor + 28);
    const extraLength = u16(view, cursor + 30);
    const commentLength = u16(view, cursor + 32);
    const localOffset = u32(view, cursor + 42);
    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLength;
    const next = nameEnd + extraLength + commentLength;
    if (next > centralOffset + centralSize || nameEnd > view.byteLength) {
      throw new Error('Nome ou metadados de uma entrada ZIP estão fora dos limites.');
    }
    const name = decoder.decode(new Uint8Array(archive, nameStart, nameLength));
    cursor = next;

    if (!name.toLowerCase().endsWith('.package')) continue;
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

    if (u32(view, localOffset) !== LOCAL_SIGNATURE) throw new Error('Cabeçalho local ZIP inválido em ' + name + '.');
    const localNameLength = u16(view, localOffset + 26);
    const localExtraLength = u16(view, localOffset + 28);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    if (dataOffset > archive.byteLength || compressedSize > archive.byteLength - dataOffset) {
      throw new Error('Dados ZIP fora dos limites em ' + name + '.');
    }

    const compressed = archive.slice(dataOffset, dataOffset + compressedSize);
    let data: ArrayBuffer;
    if (method === 0) data = compressed;
    else if (method === 8) data = await inflateRaw(compressed);
    else throw new Error('Método de compactação ZIP não suportado (' + method + ') em ' + name + '.');

    if (data.byteLength !== uncompressedSize) throw new Error('Tamanho descompactado não confere em ' + name + '.');
    if (crc32(new Uint8Array(data)) !== expectedCrc) throw new Error('Verificação CRC falhou em ' + name + '.');
    results.push({ name, data });
  }

  return results;
}

/** Inventories standalone .package files and package entries inside .zip files. */
export async function scanCcFiles(
  files: FileList | File[],
  onProgress: (progress: CcScanProgress) => void = () => undefined
): Promise<CcScanResult> {
  const summaries: DbpfPackageSummary[] = [];
  const errors: Array<{ fileName: string; message: string }> = [];

  const fileList = Array.from(files);
  for (const [fileIndex, file] of fileList.entries()) {
    onProgress({ fileName: file.name, index: fileIndex + 1, total: fileList.length });
    try {
      if (file.size > MAX_ARCHIVE_BYTES) throw new Error('Arquivo maior que o limite de 100 MB.');
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.package')) {
        const result = scanDbpfPackage(await file.arrayBuffer(), file.name);
        summaries.push(result);
      } else if (lower.endsWith('.zip')) {
        const entries = await readZipPackages(file);
        if (entries.length === 0) throw new Error('Nenhum arquivo .package foi encontrado neste ZIP.');
        for (const entry of entries) {
          try {
            summaries.push(scanDbpfPackage(entry.data, entry.name));
          } catch (error) {
            errors.push({ fileName: entry.name, message: error instanceof Error ? error.message : 'Falha ao ler pacote.' });
          }
        }
      } else {
        throw new Error('Formato não suportado. Selecione .package ou .zip.');
      }
    } catch (error) {
      errors.push({ fileName: file.name, message: error instanceof Error ? error.message : 'Falha ao importar arquivo.' });
    }
  }

  return { summaries, errors };
}

type CcWorkerResponse =
  | { type: 'progress'; fileName: string; index: number; total: number }
  | { type: 'complete'; result: CcScanResult }
  | { type: 'failure'; message: string };

export function initializeCcLibrary(): void {
  const input = document.getElementById('cc-files-input');
  const status = document.getElementById('cc-import-status');
  const results = document.getElementById('cc-import-results');
  const cancel = document.getElementById('cc-cancel-import');
  if (!(input instanceof HTMLInputElement) || !status || !results || !(cancel instanceof HTMLButtonElement)) return;

  let activeWorker: Worker | null = null;
  const resetControls = (): void => {
    input.disabled = false;
    cancel.hidden = true;
    cancel.disabled = false;
  };

  cancel.addEventListener('click', () => {
    if (!activeWorker) return;
    activeWorker.terminate();
    activeWorker = null;
    resetControls();
    input.value = '';
    status.textContent = 'Importação cancelada. Os arquivos originais não foram alterados.';
  });

  input.addEventListener('change', () => {
    const files = input.files;
    if (!files?.length) return;

    activeWorker?.terminate();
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

        worker.terminate();
        if (activeWorker === worker) activeWorker = null;
        resetControls();
        input.value = '';

        if (message.type === 'failure') {
          status.textContent = message.message;
          return;
        }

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
          card.append(title, detail);
          results.append(card);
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
          ? 'Inventário concluído. O processamento ocorreu em segundo plano; nenhum arquivo foi enviado ou salvo.'
          : 'Nenhum pacote pôde ser lido. Veja os erros abaixo.';
      });

      worker.addEventListener('error', (event: ErrorEvent) => {
        worker.terminate();
        if (activeWorker === worker) activeWorker = null;
        resetControls();
        input.value = '';
        status.textContent = 'Falha no processamento isolado: ' + (event.message || 'erro desconhecido do Worker.');
      });

      worker.postMessage({ files: Array.from(files) });
    } catch (error) {
      activeWorker?.terminate();
      activeWorker = null;
      resetControls();
      status.textContent = error instanceof Error
        ? 'Não foi possível iniciar o Worker de importação: ' + error.message
        : 'Não foi possível iniciar o processamento em segundo plano.';
    }
  });
}
