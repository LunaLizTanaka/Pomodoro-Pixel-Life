import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';

export interface LoadedAvatar {
  root: THREE.Group;
  vrm: VRM;
  dispose: () => void;
}

export async function loadVrmAvatar(file: File): Promise<LoadedAvatar> {
  if (!file.name.toLowerCase().endsWith('.vrm')) {
    throw new Error('O avatar visual precisa estar no formato .vrm.');
  }

  const objectUrl = URL.createObjectURL(file);
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));

  try {
    const gltf = await loader.loadAsync(objectUrl);
    const vrm = gltf.userData.vrm as VRM | undefined;
    if (!vrm) {
      throw new Error('O arquivo não contém um avatar VRM reconhecido.');
    }

    // VRM 0.x needs the legacy 180° orientation adjustment; VRM 1.0 is unchanged.
    VRMUtils.rotateVRM0(vrm);

    const root = new THREE.Group();
    root.name = 'Avatar importado: ' + file.name;
    root.add(vrm.scene);
    vrm.scene.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(vrm.scene);
    const size = bounds.getSize(new THREE.Vector3());
    if (!Number.isFinite(size.y) || size.y <= 0) {
      throw new Error('Não foi possível calcular o tamanho do avatar.');
    }

    vrm.scene.scale.setScalar(Math.min(2, Math.max(0.25, 1.7 / size.y)));
    vrm.scene.updateMatrixWorld(true);
    vrm.scene.position.y -= new THREE.Box3().setFromObject(vrm.scene).min.y;

    let disposed = false;
    const dispose = (): void => {
      if (disposed) return;
      disposed = true;
      VRMUtils.deepDispose(root);
    };

    return { root, vrm, dispose };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
