import './styles.css';
import { parseGeomResource } from './geom';
import { GeomPreview } from './geom-preview';

type Resource = {
  index: number; typeId: number; typeHex: string; typeName: string;
  group: number; instance: string; fileSize: number; memorySize: number; compressed: boolean;
};
type Summary = {
  format: string; gameHint: string; resourceCount: number; casPartCount: number;
  geomCount: number; imageCount: number; refpackCount: number; looksLikeSlider: boolean;
  resources: Resource[];
};
type ResultItem = { id: number; fileName: string; summary: Summary; preview: string | null };
type WorkerMessage =
  | { type: 'complete'; id: number; fileName: string; summary: Summary; preview: ArrayBuffer | null }
  | { type: 'failure'; id: number; fileName: string; message: string }
  | { type: 'geom-complete'; id: number; fileName: string; resourceIndex: number; bytes: ArrayBuffer }
  | { type: 'geom-failure'; id: number; fileName: string; resourceIndex: number; message: string };

const fileInput = document.querySelector<HTMLInputElement>('#package-input');
const status = document.querySelector<HTMLElement>('#import-status');
const packagesList = document.querySelector<HTMLElement>('#packages-list');
const resourceList = document.querySelector<HTMLElement>('#resource-list');
const activeTitle = document.querySelector<HTMLElement>('#active-title');
const activeMeta = document.querySelector<HTMLElement>('#active-meta');
const previewPanel = document.querySelector<HTMLElement>('#preview-panel');
const previewStatus = document.querySelector<HTMLElement>('#preview-status');
const progress = document.querySelector<HTMLElement>('#import-progress');
const progressLabel = document.querySelector<HTMLElement>('#progress-label');
const resourceFilter = document.querySelector<HTMLSelectElement>('#resource-filter');
const searchInput = document.querySelector<HTMLInputElement>('#resource-search');
const emptyState = document.querySelector<HTMLElement>('#empty-state');
const MAX_FILE_BYTES = 50 * 1024 * 1024;

if (!fileInput || !status || !packagesList || !resourceList || !activeTitle ||
    !activeMeta || !previewPanel || !previewStatus || !progress || !progressLabel ||
    !resourceFilter || !searchInput || !emptyState) {
  throw new Error('A interface do Sims 3 CAS Studio está incompleta.');
}

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
const results: ResultItem[] = [];
const sourceFiles = new Map<number, File>();
let activeGeomPreview: GeomPreview | null = null;
let requestedGeomResourceIndex: number | null = null;
let nextId = 1;
let selectedId: number | null = null;
let processed = 0;
let queued = 0;

worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
  const message = event.data;
  if (message.type === 'geom-failure') {
    if (message.id !== selectedId || message.resourceIndex !== requestedGeomResourceIndex) return;
    previewStatus!.textContent = 'Não foi possível montar a prévia 3D: ' + message.message;
    previewStatus!.classList.add('is-error');
    return;
  }
  if (message.type === 'geom-complete') {
    if (message.id !== selectedId || message.resourceIndex !== requestedGeomResourceIndex) return;
    try {
      activeGeomPreview?.destroy();
      const geometry = parseGeomResource(message.bytes);
      previewPanel!.replaceChildren();
      const canvas = document.createElement('canvas');
      canvas.className = 'geom-preview-canvas';
      canvas.setAttribute('aria-label', 'Prévia 3D da malha GEOM');
      previewPanel!.append(canvas);
      activeGeomPreview = new GeomPreview(canvas, geometry);
      previewStatus!.classList.remove('is-error');
      previewStatus!.textContent = 'Prévia GEOM: ' + geometry.vertexCount.toLocaleString('pt-BR') +
        ' vértices · ' + geometry.triangleCount.toLocaleString('pt-BR') + ' triângulos · ' +
        geometry.boneHashes.length + ' hashes de osso. Arraste para girar e use pinça para zoom.';
    } catch (error) {
      previewPanel!.replaceChildren();
      const placeholder = document.createElement('div');
      placeholder.className = 'preview-placeholder';
      placeholder.textContent = error instanceof Error ? error.message : 'Não foi possível interpretar a malha GEOM.';
      previewPanel!.append(placeholder);
      previewStatus!.textContent = 'Falha ao interpretar GEOM.';
      previewStatus!.classList.add('is-error');
    }
    return;
  }
  if (message.type === 'failure') {
    addError(message.fileName, message.message);
    finishOne();
    return;
  }
  const previewUrl = message.preview ? URL.createObjectURL(new Blob([message.preview], { type: 'image/png' })) : null;
  const item: ResultItem = {
    id: message.id,
    fileName: message.fileName,
    summary: message.summary,
    preview: previewUrl
  };
  results.push(item);
  renderPackage(item);
  if (selectedId === null) selectPackage(item.id);
  finishOne();
});

worker.addEventListener('error', event => {
  setStatus('O leitor em segundo plano falhou: ' + event.message, true);
});

fileInput.addEventListener('change', () => {
  const files = Array.from(fileInput.files ?? []);
  fileInput.value = '';
  if (files.length === 0) return;
  const valid = files.filter(file => file.name.toLowerCase().endsWith('.package'));
  const wrong = files.length - valid.length;
  if (wrong > 0) addError('Arquivos ignorados', 'Nesta etapa, selecione arquivos .package individuais. ZIP será tratado em uma etapa separada.');
  const tooLarge = valid.filter(file => file.size > MAX_FILE_BYTES);
  tooLarge.forEach(file => addError(file.name, 'O limite atual por pacote é 50 MB para manter a importação viável em celulares.'));
  const accepted = valid.filter(file => file.size <= MAX_FILE_BYTES);
  if (accepted.length === 0) {
    if (wrong === 0 && tooLarge.length === 0) setStatus('Nenhum arquivo válido foi selecionado.');
    return;
  }
  queued += accepted.length;
  progress.hidden = false;
  updateProgress();
  setStatus('Lendo pacotes localmente. Os arquivos não são enviados para o servidor.');
  for (const file of accepted) {
    const id = nextId++;
    sourceFiles.set(id, file);
    void file.arrayBuffer().then(bytes => {
      worker.postMessage({ type: 'inspect', id, fileName: file.name, bytes }, [bytes]);
    }).catch(error => {
      addError(file.name, error instanceof Error ? error.message : 'Não foi possível ler o arquivo.');
      finishOne();
    });
  }
});

resourceFilter.addEventListener('change', renderSelectedResources);
searchInput.addEventListener('input', renderSelectedResources);

function setStatus(message: string, isError = false): void {
  status.textContent = message;
  status.classList.toggle('is-error', isError);
}
function finishOne(): void {
  processed += 1;
  updateProgress();
  if (processed >= queued) {
    setStatus('Importação concluída. Selecione um pacote para examinar seus recursos.');
    progress.hidden = true;
  }
}
function updateProgress(): void {
  const pct = queued > 0 ? Math.round((processed / queued) * 100) : 0;
  const bar = progress.querySelector<HTMLElement>('.progress-fill');
  const label = progressLabel;
  if (bar) bar.style.width = pct + '%';
  if (label) label.textContent = processed + ' de ' + queued + ' pacotes';
}
function addError(fileName: string, message: string): void {
  const card = document.createElement('article');
  card.className = 'package-card package-error';
  const heading = document.createElement('strong');
  heading.textContent = fileName;
  const description = document.createElement('p');
  description.textContent = message;
  card.append(heading, description);
  packagesList?.prepend(card);
}
function formatBytes(value: number): string {
  if (value < 1024) return value + ' B';
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + ' KB';
  return (value / (1024 * 1024)).toFixed(2) + ' MB';
}
function makeStat(label: string, value: number | string): HTMLElement {
  const element = document.createElement('div');
  element.className = 'stat';
  const number = document.createElement('strong');
  number.textContent = String(value);
  const caption = document.createElement('span');
  caption.textContent = label;
  element.append(number, caption);
  return element;
}
function renderPackage(item: ResultItem): void {
  const card = document.createElement('article');
  card.className = 'package-card';
  card.dataset.id = String(item.id);

  const thumb = document.createElement('div');
  thumb.className = 'package-thumb';
  if (item.preview) {
    const image = document.createElement('img');
    image.src = item.preview;
    image.alt = 'Miniatura embutida de ' + item.fileName;
    thumb.append(image);
  } else {
    const fallback = document.createElement('span');
    fallback.textContent = item.summary.looksLikeSlider ? 'MORPH' : 'SEM PNG';
    thumb.append(fallback);
  }

  const body = document.createElement('div');
  body.className = 'package-card-body';
  const title = document.createElement('strong');
  title.textContent = item.fileName;
  const hint = document.createElement('p');
  hint.textContent = item.summary.gameHint;
  const chips = document.createElement('div');
  chips.className = 'chips';
  chips.append(
    chip(item.summary.casPartCount + ' CASP'),
    chip(item.summary.geomCount + ' GEOM'),
    chip(item.summary.resourceCount + ' recursos')
  );
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button-small';
  button.textContent = 'Examinar pacote';
  button.addEventListener('click', () => selectPackage(item.id));
  body.append(title, hint, chips, button);
  card.append(thumb, body);
  packagesList?.append(card);
  emptyState!.hidden = true;
}
function chip(value: string): HTMLElement {
  const element = document.createElement('span');
  element.className = 'chip';
  element.textContent = value;
  return element;
}
function selectPackage(id: number): void {
  const item = results.find(entry => entry.id === id);
  if (!item) return;
  selectedId = id;
  requestedGeomResourceIndex = null;
  activeGeomPreview?.destroy();
  activeGeomPreview = null;
  previewStatus!.classList.remove('is-error');
  document.querySelectorAll<HTMLElement>('.package-card[data-id]').forEach(card => {
    card.classList.toggle('is-selected', card.dataset.id === String(id));
  });
  activeTitle!.textContent = item.fileName;
  activeMeta!.textContent = item.summary.gameHint + ' · ' + item.summary.format;
  previewPanel!.replaceChildren();
  if (item.preview) {
    const image = document.createElement('img');
    image.src = item.preview;
    image.alt = 'Miniatura do conteúdo ' + item.fileName;
    previewPanel!.append(image);
    previewStatus!.textContent = 'Miniatura PNG extraída do próprio .package.';
  } else {
    const message = document.createElement('div');
    message.className = 'preview-placeholder';
    message.textContent = item.summary.looksLikeSlider
      ? 'Este pacote parece conter morphs/sliders. Esses arquivos normalmente não têm miniatura estática: seu efeito só aparece aplicado a uma Sim.'
      : 'Não foi encontrada uma miniatura PNG estática. Isso não significa que o pacote esteja vazio ou inválido.';
    previewPanel!.append(message);
    previewStatus!.textContent = 'Sem miniatura embutida identificável.';
  }
  renderSelectedStats(item);
  renderSelectedResources();
}
function renderSelectedStats(item: ResultItem): void {
  const stats = document.querySelector<HTMLElement>('#active-stats');
  if (!stats) return;
  stats.replaceChildren(
    makeStat('CASP', item.summary.casPartCount),
    makeStat('GEOM', item.summary.geomCount),
    makeStat('IMG / textura', item.summary.imageCount),
    makeStat('RefPack', item.summary.refpackCount),
    makeStat('Recursos', item.summary.resourceCount)
  );
  const alert = document.querySelector<HTMLElement>('#cas-detection');
  if (alert) {
    alert.className = item.summary.casPartCount > 0 ? 'detection detection-good' : 'detection';
    alert.textContent = item.summary.casPartCount > 0
      ? 'Peça de CAS identificada (CASP). Malhas GEOM: ' + item.summary.geomCount + '.'
      : item.summary.looksLikeSlider
        ? 'Possível arquivo de morph/slider. Ele altera uma Sim, mas não é uma peça CAS vestível.'
        : 'Não foi encontrado CASP neste arquivo. Pode ser textura, dependência, outro tipo de recurso ou um pacote não reconhecido.';
  }
}
function renderSelectedResources(): void {
  const item = results.find(entry => entry.id === selectedId);
  if (!item) return;
  resourceList!.replaceChildren();
  const query = searchInput!.value.trim().toLowerCase();
  const filter = resourceFilter!.value;
  const filtered = item.summary.resources.filter(resource => {
    const isCas = resource.typeId === 0x034aeecb;
    const isGeom = resource.typeId === 0x015a1849;
    const isImage = resource.typeId === 0x00b2d882 || resource.typeId === 0x8ffb80f6;
    const matchesFilter = filter === 'all' || (filter === 'casp' && isCas) ||
      (filter === 'geom' && isGeom) || (filter === 'image' && isImage);
    const searchable = [resource.typeName, resource.typeHex, resource.instance, String(resource.group)].join(' ').toLowerCase();
    return matchesFilter && (!query || searchable.includes(query));
  });
  const fragment = document.createDocumentFragment();
  for (const resource of filtered.slice(0, 250)) {
    const row = document.createElement('div');
    row.className = 'resource-row';
    const main = document.createElement('div');
    const heading = document.createElement('strong');
    heading.textContent = resource.typeName;
    const id = document.createElement('small');
    id.textContent = resource.typeHex + ' · instance ' + resource.instance;
    main.append(heading, id);
    const actions = document.createElement('div');
    actions.className = 'resource-actions';
    const size = document.createElement('span');
    size.className = 'resource-size';
    size.textContent = formatBytes(resource.memorySize) + (resource.compressed ? ' · RefPack' : '');
    actions.append(size);
    if (resource.typeId === 0x015a1849) {
      const previewButton = document.createElement('button');
      previewButton.type = 'button';
      previewButton.className = 'button button-small geom-preview-button';
      previewButton.textContent = 'Prévia 3D';
      previewButton.addEventListener('click', () => requestGeomPreview(item.id, resource));
      actions.append(previewButton);
    }
    row.append(main, actions);
    fragment.append(row);
  }
  resourceList!.append(fragment);
  if (filtered.length === 0) {
    const note = document.createElement('p');
    note.className = 'empty-note';
    note.textContent = 'Nenhum recurso corresponde ao filtro.';
    resourceList!.append(note);
  } else if (filtered.length > 250) {
    const note = document.createElement('p');
    note.className = 'empty-note';
    note.textContent = 'Mostrando os primeiros 250 de ' + filtered.length + ' recursos. Refine a busca para localizar outros.';
    resourceList!.append(note);
  }
}


async function requestGeomPreview(packageId: number, resource: Resource): Promise<void> {
  const source = sourceFiles.get(packageId);
  if (!source) {
    previewStatus!.textContent = 'Selecione novamente o arquivo .package para abrir esta malha.';
    previewStatus!.classList.add('is-error');
    return;
  }
  activeGeomPreview?.destroy();
  activeGeomPreview = null;
  requestedGeomResourceIndex = resource.index;
  previewPanel!.replaceChildren();
  const loading = document.createElement('div');
  loading.className = 'preview-placeholder';
  loading.textContent = 'Extraindo e interpretando a malha GEOM…';
  previewPanel!.append(loading);
  previewStatus!.classList.remove('is-error');
  previewStatus!.textContent = 'Processamento local em segundo plano. Nenhum arquivo é enviado.';
  try {
    const bytes = await source.arrayBuffer();
    worker.postMessage({
      type: 'extract-geom',
      id: packageId,
      fileName: source.name,
      resourceIndex: resource.index,
      bytes
    }, [bytes]);
  } catch (error) {
    previewStatus!.textContent = error instanceof Error ? error.message : 'Não foi possível reler o pacote.';
    previewStatus!.classList.add('is-error');
  }
}

window.addEventListener('pagehide', () => {
  activeGeomPreview?.destroy();
  worker.terminate();
  for (const item of results) {
    if (item.preview) URL.revokeObjectURL(item.preview);
  }
}, { once: true });
