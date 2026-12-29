import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {VRMLoaderPlugin,type VRM} from '@pixiv/three-vrm';
export interface LoadedAvatar{root:THREE.Group;vrm:VRM;dispose:()=>void}
export async function loadVrmAvatar(file:File):Promise<LoadedAvatar>{
 if(!file.name.toLowerCase().endsWith('.vrm'))throw new Error('O avatar visual precisa estar no formato .vrm.');
 const url=URL.createObjectURL(file),loader=new GLTFLoader();loader.register(parser=>new VRMLoaderPlugin(parser));
 try{
  const gltf=await loader.loadAsync(url),vrm=gltf.userData.vrm as VRM|undefined;
  if(!vrm)throw new Error('O arquivo não contém um avatar VRM reconhecido.');
  const root=new THREE.Group();root.name='Avatar importado: '+file.name;root.add(vrm.scene);vrm.scene.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(vrm.scene),size=bounds.getSize(new THREE.Vector3());
  if(!Number.isFinite(size.y)||size.y<=0)throw new Error('Não foi possível calcular o tamanho do avatar.');
  vrm.scene.scale.setScalar(Math.min(2,Math.max(.25,1.7/size.y)));vrm.scene.updateMatrixWorld(true);
  vrm.scene.position.y-=new THREE.Box3().setFromObject(vrm.scene).min.y;
  let disposed=false;
  const dispose=()=>{if(disposed)return;disposed=true;root.traverse(object=>{if(!(object instanceof THREE.Mesh))return;object.geometry.dispose();const materials=Array.isArray(object.material)?object.material:[object.material];for(const material of materials){for(const value of Object.values(material))if(value instanceof THREE.Texture)value.dispose();material.dispose();}});};
  return{root,vrm,dispose};
 }finally{URL.revokeObjectURL(url);}
}