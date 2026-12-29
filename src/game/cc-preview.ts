import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

interface PreviewState {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  clock: THREE.Clock;
  currentRoot: THREE.Group | null;
  mixer: THREE.AnimationMixer | null;
  frame: number;
  observer: ResizeObserver | null;
}

let state: PreviewState | null = null;
let closeBound = false;
let previewGeneration = 0;

function disposeObject(root: THREE.Object3D): void {
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

function closePreview(): void {
  previewGeneration += 1;
  const modal = document.getElementById('cc-preview-modal');
  if (modal) {
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
  }
  document.body.classList.remove('cc-preview-open');
  if (!state) return;
  cancelAnimationFrame(state.frame);
  state.controls.enabled = false;
  state.controls.reset();
  state.mixer?.stopAllAction();
  state.mixer = null;
  if (state.currentRoot) {
    state.scene.remove(state.currentRoot);
    disposeObject(state.currentRoot);
    state.currentRoot = null;
  }
}

function renderFrame(): void {
  if (!state) return;
  const modal = document.getElementById('cc-preview-modal');
  if (!modal || modal.hidden) return;
  state.frame = requestAnimationFrame(renderFrame);
  const delta = Math.min(state.clock.getDelta(), 0.05);
  state.controls.update();
  state.mixer?.update(delta);
  state.renderer.render(state.scene, state.camera);
}

function ensureRenderer(): PreviewState {
  if (state) return state;
  const canvas = document.getElementById('cc-preview-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Canvas de prévia 3D não encontrado.');

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'low-power'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf3e8e4);
  scene.add(new THREE.HemisphereLight(0xfff8f3, 0x8c746e, 2.0));
  const key = new THREE.DirectionalLight(0xffeee1, 2.4);
  key.position.set(-3, 6, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xe6d9ff, 0.9);
  fill.position.set(4, 3, -4);
  scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 48),
    new THREE.MeshStandardMaterial({ color: 0xe6d4d0, roughness: 1, metalness: 0 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.015;
  scene.add(floor);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 500);
  camera.position.set(3.3, 2.6, 3.7);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 0.8;
  controls.maxDistance = 15;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.target.set(0, 0.85, 0);
  controls.update();

  state = {
    renderer,
    scene,
    camera,
    controls,
    clock: new THREE.Clock(),
    currentRoot: null,
    mixer: null,
    frame: 0,
    observer: null
  };

  const resize = (): void => {
    if (!state) return;
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    state.camera.aspect = width / height;
    state.camera.updateProjectionMatrix();
    state.renderer.setSize(width, height, false);
    state.renderer.render(state.scene, state.camera);
  };
  state.observer = new ResizeObserver(resize);
  state.observer.observe(canvas);
  resize();

  if (!closeBound) {
    closeBound = true;
    document.getElementById('cc-preview-close')?.addEventListener('click', closePreview);
    document.getElementById('cc-preview-modal')?.addEventListener('pointerdown', event => {
      if (event.target === event.currentTarget) closePreview();
    });
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') closePreview();
    });
  }

  return state;
}

let thumbnailRenderer: THREE.WebGLRenderer | null = null;
let thumbnailQueue: Promise<void> = Promise.resolve();

function getThumbnailRenderer(): THREE.WebGLRenderer {
  if (thumbnailRenderer) return thumbnailRenderer;
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 180;
  thumbnailRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  thumbnailRenderer.setPixelRatio(1);
  thumbnailRenderer.setSize(240, 180, false);
  thumbnailRenderer.outputColorSpace = THREE.SRGBColorSpace;
  thumbnailRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  thumbnailRenderer.toneMappingExposure = 1.1;
  return thumbnailRenderer;
}

async function renderCcThumbnail(blob: Blob): Promise<string> {
  const renderer = getThumbnailRenderer();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf3e8e4);
  scene.add(new THREE.HemisphereLight(0xfff8f3, 0x8c746e, 2));
  const light = new THREE.DirectionalLight(0xffeee1, 2.4);
  light.position.set(-3, 6, 4);
  scene.add(light);
  const url = URL.createObjectURL(blob);
  let root: THREE.Object3D | null = null;
  try {
    const gltf = await new GLTFLoader().loadAsync(url);
    root = gltf.scene;
    root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const max = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(max) || max <= 0) throw new Error('Modelo sem dimensões válidas.');
    root.scale.setScalar(1.55 / max);
    root.position.set(-center.x * root.scale.x, -bounds.min.y * root.scale.y, -center.z * root.scale.z);
    scene.add(root);
    const camera = new THREE.PerspectiveCamera(38, 240 / 180, 0.01, 500);
    camera.position.set(2.8, 2.1, 3.3);
    camera.lookAt(0, Math.max(0.45, size.y * root.scale.y * 0.46), 0);
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/webp', 0.82);
  } finally {
    if (root) disposeObject(root);
    URL.revokeObjectURL(url);
  }
}

/** Reuse one WebGL context and serialize jobs to avoid exhausting mobile GPU contexts. */
export function createCcThumbnail(blob: Blob): Promise<string> {
  const task = thumbnailQueue.then(() => renderCcThumbnail(blob));
  thumbnailQueue = task.then(() => undefined, () => undefined);
  return task;
}

export async function openCcPreview(blob: Blob, name: string): Promise<void> {
  const modal = document.getElementById('cc-preview-modal');
  const title = document.getElementById('cc-preview-title');
  const status = document.getElementById('cc-preview-status');
  if (!modal || !title || !status) throw new Error('Interface da prévia 3D não encontrada.');

  closePreview();
  const requestId = ++previewGeneration;
  modal.hidden = false;
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('cc-preview-open');
  title.textContent = name;
  status.textContent = 'Carregando modelo GLB…';

  try {
    const current = ensureRenderer();
    current.controls.enabled = true;
    const url = URL.createObjectURL(blob);
    let gltf;
    try {
      gltf = await new GLTFLoader().loadAsync(url);
    } finally {
      URL.revokeObjectURL(url);
    }

    // A slower request must not replace a newer preview or resurrect a closed
    // modal. Dispose its GPU resources immediately when it loses the race.
    if (requestId !== previewGeneration || modal.hidden) {
      disposeObject(gltf.scene);
      return;
    }

    const root = new THREE.Group();
    root.name = 'Prévia: ' + name;
    root.add(gltf.scene);
    root.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
      disposeObject(root);
      throw new Error('O modelo GLB não possui dimensões válidas.');
    }

    root.scale.setScalar(1.7 / maxDimension);
    root.position.set(
      -center.x * root.scale.x,
      -bounds.min.y * root.scale.y,
      -center.z * root.scale.z
    );
    current.scene.add(root);
    current.currentRoot = root;

    const scaledSize = size.clone().multiplyScalar(root.scale.x);
    const objectHeight = Math.max(0.4, scaledSize.y);
    current.camera.position.set(
      Math.max(2.1, maxDimension * 2.1),
      Math.max(1.6, objectHeight * 1.35),
      Math.max(2.1, maxDimension * 2.5)
    );
    current.controls.target.set(0, objectHeight * 0.48, 0);
    current.controls.update();

    if (gltf.animations.length > 0) {
      current.mixer = new THREE.AnimationMixer(gltf.scene);
      const action = current.mixer.clipAction(gltf.animations[0]);
      action.play();
      status.textContent = 'Prévia carregada · ' + gltf.animations.length + ' animação(ões) incorporada(s). Arraste para girar e use a roda/pinça para aproximar.';
    } else {
      status.textContent = 'Prévia carregada. Arraste para girar e use a roda/pinça para aproximar.';
    }
    current.clock.start();
    current.renderer.render(current.scene, current.camera);
    current.frame = requestAnimationFrame(renderFrame);
  } catch (error) {
    if (requestId !== previewGeneration || modal.hidden) return;
    status.textContent = error instanceof Error
      ? 'Não foi possível abrir este GLB: ' + error.message
      : 'Não foi possível abrir este GLB.';
  }
}
