import { readCcPackageBytes, scanCcFiles } from './cc-library';

type CcWorkerRequest =
  | { type: 'scan'; files: File[] }
  | { type: 'convert'; sourceId: string };

type CcWorkerResponse =
  | { type: 'progress'; fileName: string; index: number; total: number }
  | { type: 'complete'; result: Awaited<ReturnType<typeof scanCcFiles>> }
  | { type: 'converted'; sourceId: string; fileName: string; packageName: string; assets: Array<{ name: string; glb: ArrayBuffer; manifest: string }> }
  | { type: 'conversion-failure'; sourceId: string; message: string }
  | { type: 'failure'; message: string };

interface CcWorkerScope {
  addEventListener(type: 'message', listener: (event: MessageEvent<CcWorkerRequest>) => void): void;
  postMessage(message: CcWorkerResponse, transfer?: Transferable[]): void;
  location: Location;
}

interface SimsConverterModule {
  default: () => Promise<unknown>;
  convert_package_assets: (input: Uint8Array) => Array<{ name: string; glb: Uint8Array }>;
  convert_package_assets_with_metadata?: (input: Uint8Array) => Array<{
    name: string; glb: Uint8Array; manifest?: string
  }>;
}

interface ConvertedCcAsset {
  name: string;
  glb: Uint8Array;
  manifest?: string;
}

interface PackageSource {
  file: File;
  entryIndex?: number;
  packageName: string;
}

const workerScope = self as unknown as CcWorkerScope;
const sources = new Map<string, PackageSource>();
let converterPromise: Promise<SimsConverterModule> | null = null;

async function loadConverter(): Promise<SimsConverterModule> {
  if (!converterPromise) {
    converterPromise = (async () => {
      const url = new URL(import.meta.env.BASE_URL + 'wasm/sims_converter.js', workerScope.location.origin).href;
      const module = await import(/* @vite-ignore */ url) as SimsConverterModule;
      await module.default();
      return module;
    })();
  }
  return converterPromise;
}

workerScope.addEventListener('message', event => {
  const request = event.data;
  if (request.type === 'scan') {
    sources.clear();
    void (async () => {
      try {
        const result = await scanCcFiles(request.files, progress => {
          workerScope.postMessage({
            type: 'progress',
            fileName: progress.fileName,
            index: progress.index,
            total: progress.total
          });
        }, (sourceId, file, entryIndex, packageName) => {
          sources.set(sourceId, { file, entryIndex, packageName: packageName || file.name });
        });
        workerScope.postMessage({ type: 'complete', result });
      } catch (error) {
        workerScope.postMessage({
          type: 'failure',
          message: error instanceof Error ? error.message : 'Falha inesperada ao processar os pacotes.'
        });
      }
    })();
    return;
  }

  const source = sources.get(request.sourceId);
  if (!source) {
    workerScope.postMessage({
      type: 'conversion-failure',
      sourceId: request.sourceId,
      message: 'A origem deste pacote não está mais disponível nesta sessão. Selecione-o novamente.'
    });
    return;
  }

  void (async () => {
    try {
      const bytes = await readCcPackageBytes(source.file, source.entryIndex);
      const converter = await loadConverter();
      const converted: ConvertedCcAsset[] = converter.convert_package_assets_with_metadata
        ? converter.convert_package_assets_with_metadata(new Uint8Array(bytes))
        : converter.convert_package_assets(new Uint8Array(bytes));
      const assets = converted.map(asset => {
        const bytesView = asset.glb;
        const glb = bytesView.buffer.slice(
          bytesView.byteOffset,
          bytesView.byteOffset + bytesView.byteLength
        ) as ArrayBuffer;
        return {
          name: asset.name,
          glb,
          manifest: typeof asset.manifest === 'string' ? asset.manifest : '{}'
        };
      });
      if (assets.length === 0) throw new Error('no_mesh');
      workerScope.postMessage({
        type: 'converted',
        sourceId: request.sourceId,
        fileName: source.file.name,
        packageName: source.packageName,
        assets
      }, assets.map(asset => asset.glb));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      workerScope.postMessage({
        type: 'conversion-failure',
        sourceId: request.sourceId,
        message: formatConversionError(message)
      });
    }
  })();
});


function formatConversionError(message: string): string {
  if (message.includes('no_mesh')) {
    return 'Este pacote não contém uma malha 3D convertível. Pode ser um pacote de recoloração, dependência ou conteúdo sem geometria própria.';
  }
  if (message.includes('unsupported_game_version')) {
    return 'Este conversor inicial aceita pacotes do The Sims 4; a versão detectada não é compatível.';
  }
  if (message.includes('package_too_large')) {
    return 'O pacote excede o limite de 50 MB definido para conversão neste navegador.';
  }
  if (message.includes('converted_model_too_large')) {
    return 'O GLB resultante excedeu o limite de memória configurado.';
  }
  return 'Falha ao converter o pacote: ' + message;
}
