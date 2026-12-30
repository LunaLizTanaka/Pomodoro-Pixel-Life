/// Dedicated worker for the independent The Sims 3 CAS pipeline.
/// It does not import or call the legacy Sims 4 CC converter.
type Request =
  | { type: 'inspect'; id: number; fileName: string; bytes: ArrayBuffer }
  | { type: 'extract-geom'; id: number; fileName: string; resourceIndex: number; bytes: ArrayBuffer };
type WorkerContext = {
  location: Location;
  addEventListener(type: 'message', listener: (event: MessageEvent<Request>) => void): void;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};
type Sims3CasModule = {
  default: () => Promise<unknown>;
  inspect_package: (input: Uint8Array) => string;
  find_preview_image: (input: Uint8Array) => Uint8Array;
  extract_geom_resource: (input: Uint8Array, resourceIndex: number) => Uint8Array;
};
const scope = self as unknown as WorkerContext;
let modulePromise: Promise<Sims3CasModule> | null = null;

async function loadReader(): Promise<Sims3CasModule> {
  if (!modulePromise) {
    modulePromise = (async () => {
      const url = new URL(import.meta.env.BASE_URL + 'cas-wasm/sims3_cas.js', scope.location.origin).href;
      const module = await import(/* @vite-ignore */ url) as Sims3CasModule;
      await module.default();
      return module;
    })();
  }
  return modulePromise;
}

scope.addEventListener('message', event => {
  const request = event.data as Request;
  if (!request || (request.type !== 'inspect' && request.type !== 'extract-geom')) return;
  void (async () => {
    try {
      const reader = await loadReader();
      const input = new Uint8Array(request.bytes);
      if (request.type === 'extract-geom') {
        const resource = reader.extract_geom_resource(input, request.resourceIndex);
        const bytes = resource.buffer.slice(resource.byteOffset, resource.byteOffset + resource.byteLength) as ArrayBuffer;
        scope.postMessage({ type: 'geom-complete', id: request.id, fileName: request.fileName, resourceIndex: request.resourceIndex, bytes }, [bytes]);
        return;
      }
      const summary = JSON.parse(reader.inspect_package(input));
      let preview: ArrayBuffer | null = null;
      try {
        const png = reader.find_preview_image(input);
        preview = png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
      } catch {
        // Many TS3 packages, especially sliders/morphs, do not have a static PNG.
      }
      scope.postMessage(
        { type: 'complete', id: request.id, fileName: request.fileName, summary, preview },
        preview ? [preview] : []
      );
    } catch (error) {
      scope.postMessage({
        type: request.type === 'inspect' ? 'failure' : 'geom-failure',
        id: request.id,
        ...(request.type === 'extract-geom' ? { resourceIndex: request.resourceIndex } : {}),
        fileName: request.fileName,
        message: error instanceof Error ? error.message : String(error)
      });
    }
  })();
});
