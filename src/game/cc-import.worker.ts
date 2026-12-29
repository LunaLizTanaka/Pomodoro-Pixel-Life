import { scanCcFiles } from './cc-library';

interface CcWorkerRequest {
  files: File[];
}

interface CcWorkerResponse {
  type: 'progress' | 'complete' | 'failure';
  fileName?: string;
  index?: number;
  total?: number;
  result?: Awaited<ReturnType<typeof scanCcFiles>>;
  message?: string;
}

interface CcWorkerScope {
  addEventListener(type: 'message', listener: (event: MessageEvent<CcWorkerRequest>) => void): void;
  postMessage(message: CcWorkerResponse): void;
}

const workerScope = self as unknown as CcWorkerScope;

workerScope.addEventListener('message', event => {
  void (async () => {
    try {
      const result = await scanCcFiles(event.data.files, progress => {
        workerScope.postMessage({
          type: 'progress',
          fileName: progress.fileName,
          index: progress.index,
          total: progress.total
        });
      });
      workerScope.postMessage({ type: 'complete', result });
    } catch (error) {
      workerScope.postMessage({
        type: 'failure',
        message: error instanceof Error ? error.message : 'Falha inesperada ao processar os pacotes.'
      });
    }
  })();
});
