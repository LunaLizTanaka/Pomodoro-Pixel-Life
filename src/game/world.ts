import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export interface InteractableObject {id:'bed'|'desk'|'kitchen'|'sofa'|'phone'|'bathroom'|'plant';title:string;description:string;actions:string[];}
export const INTERACTABLES:Record<InteractableObject['id'],InteractableObject>={
 bed:{id:'bed',title:'Cama',description:'Um lugar para descansar e recuperar energia.',actions:['sleep']},
 desk:{id:'desk',title:'Escrivaninha',description:'Use a mesa para estudar ou praticar desenho.',actions:['study','draw']},
 kitchen:{id:'kitchen',title:'Cozinha',description:'Prepare alguma coisa para comer.',actions:['snack']},
 sofa:{id:'sofa',title:'Sofá',description:'Um canto confortável para relaxar.',actions:['relax']},
 phone:{id:'phone',title:'Celular',description:'Converse com alguém ou ouça música.',actions:['chat','music']},
 bathroom:{id:'bathroom',title:'Banheiro',description:'Cuide da higiene e recupere um pouco de conforto.',actions:['shower']},
 plant:{id:'plant',title:'Planta',description:'Cuide da planta e pratique jardinagem.',actions:['garden']}
};
const colors={wall:0xf4e8e4,floor:0xd9c3b6,trim:0xb88f8d,pink:0xe7b9c5,rose:0xc9899b,cream:0xf8eee3,wood:0xb98f70,dark:0x795d50,green:0x829b80,blue:0x9ebdc7};
const mat=(color:number)=>new THREE.MeshStandardMaterial({color,roughness:.85});
function box(parent:THREE.Group,name:string,size:[number,number,number],pos:[number,number,number],color:number,id?:InteractableObject['id'],shadow=true){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),mat(color));mesh.name=name;mesh.position.set(...pos);mesh.castShadow=shadow;mesh.receiveShadow=true;if(id)mesh.userData.interaction=id;parent.add(mesh);return mesh;
}
export function createRoom(scene:THREE.Scene):THREE.Mesh{
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(12,10),mat(colors.floor));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const room=new THREE.Group();
 box(room,'Parede do fundo',[12,6,.2],[0,3,-5],colors.wall,undefined,false);
 box(room,'Parede esquerda',[.2,6,10],[-6,3,0],colors.wall,undefined,false);
 box(room,'Rodapé',[12,.18,.22],[0,.12,-4.84],colors.trim,undefined,false);
 box(room,'Janela',[2.45,1.85,.03],[-.15,3.65,-4.73],colors.blue,undefined,false);
 box(room,'Tapete',[3.3,.035,2.4],[.1,.025,.15],0xe8cbd1,undefined,false);scene.add(room);
 const bed=new THREE.Group();bed.userData.fallbackFurniture='bed';
 box(bed,'Estrutura da cama',[2.35,.3,3.15],[-3.25,.22,-2.65],colors.dark,'bed');
 box(bed,'Colchão',[2.22,.28,3.02],[-3.25,.48,-2.65],colors.cream,'bed');
 box(bed,'Travesseiro',[1.35,.18,.72],[-3.25,.72,-3.68],colors.pink,'bed');
 box(bed,'Cobertor',[2.18,.12,1.75],[-3.25,.68,-1.95],colors.rose,'bed');scene.add(bed);
 const desk=new THREE.Group();desk.userData.fallbackFurniture='desk';
 box(desk,'Mesa',[2.65,.18,1.25],[2.9,1.15,-3.95],colors.wood,'desk');
 for(const x of [1.85,3.95])box(desk,'Pé',[.14,1.1,.14],[x,.58,-3.95],colors.dark,'desk');
 box(desk,'Notebook',[.9,.62,.07],[2.9,1.61,-4.28],0x515c6c,'desk');box(desk,'Cadeira',[.9,.2,.85],[2.9,.62,-2.62],colors.pink,'desk');scene.add(desk);
 const kitchen=new THREE.Group();box(kitchen,'Balcão',[2.1,1.05,.9],[-4.45,.58,2.65],colors.cream,'kitchen');box(kitchen,'Tampo',[2.2,.14,1],[-4.45,1.14,2.65],colors.wood,'kitchen');scene.add(kitchen);
 const sofa=new THREE.Group();sofa.userData.fallbackFurniture='sofa';box(sofa,'Sofá',[2.8,.62,1.15],[.15,.52,3.55],colors.rose,'sofa');box(sofa,'Encosto',[2.8,1.15,.34],[.15,1.05,4],colors.pink,'sofa');scene.add(sofa);
 const phone=new THREE.Group();phone.userData.fallbackFurniture='phone';box(phone,'Mesinha',[.9,.85,.8],[1.9,.48,2.1],colors.wood,'phone');box(phone,'Celular',[.25,.08,.45],[1.9,.95,2.1],0x424a58,'phone');scene.add(phone);
 const bathroom=new THREE.Group();
 box(bathroom,'Base do chuveiro',[1.7,.16,1.5],[4.3,.09,-.6],colors.cream,'bathroom');
 box(bathroom,'Painel do chuveiro',[1.7,2.1,.08],[4.3,1.1,-1.32],colors.blue,'bathroom');
 box(bathroom,'Lateral do chuveiro',[.08,2.1,1.45],[5.12,1.1,-.6],colors.blue,'bathroom');
 box(bathroom,'Pia',[.95,.72,.55],[4.45,.43,1.1],colors.cream,'bathroom');
 box(bathroom,'Tampo da pia',[1.02,.12,.62],[4.45,.84,1.1],colors.blue,'bathroom');
 scene.add(bathroom);
 const plant=new THREE.Group();
 const pot=new THREE.Mesh(new THREE.CylinderGeometry(.24,.3,.48,16),mat(0xc28e7f));
 pot.position.set(-4.7,.24,-.1);pot.castShadow=true;pot.userData.interaction='plant';plant.add(pot);
 for(let index=0;index<5;index++){
  const leaf=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),mat(colors.green));
  leaf.scale.set(.65,1.35,.65);
  leaf.position.set(-4.7+Math.cos(index*1.25)*.2,.68+(index%2)*.1,-.1+Math.sin(index*1.25)*.18);
  leaf.castShadow=true;leaf.userData.interaction='plant';plant.add(leaf);
 }
 scene.add(plant);
 return floor;
}

const FURNITURE_ASSETS = [
 {id:'bed',url:'https://cdn.3dassets.dev/assets/38770/v1/model.glb',position:[-3.25,0,-2.65] as [number,number,number],rotation:0},
 {id:'desk',url:'https://cdn.3dassets.dev/assets/38795/v1/model.glb',position:[2.9,0,-3.95] as [number,number,number],rotation:0},
 {id:'sofa',url:'https://cdn.3dassets.dev/assets/38778/v1/model.glb',position:[.15,0,3.55] as [number,number,number],rotation:Math.PI},
 {id:'phone',url:'https://cdn.3dassets.dev/assets/38790/v1/model.glb',position:[1.9,0,2.1] as [number,number,number],rotation:0}
] as const;

/** Loads CC0 GLB furniture and preserves the procedural placeholder if a request fails. */
export async function loadFurnitureAssets(scene:THREE.Scene):Promise<void>{
 const loader=new GLTFLoader();
 await Promise.all(FURNITURE_ASSETS.map(async asset=>{
  try{
   const gltf=await loader.loadAsync(asset.url);
   const model=gltf.scene;
   model.name='Móvel externo: '+asset.id;
   model.position.set(...asset.position);
   model.rotation.y=asset.rotation;
   model.traverse(object=>{
    if(object instanceof THREE.Mesh){object.castShadow=true;object.receiveShadow=true;}
   });
   const fallback=scene.children.find(child=>child.userData.fallbackFurniture===asset.id);
   if(fallback)scene.remove(fallback);
   const wrapper=new THREE.Group();
   wrapper.userData.interaction=asset.id;
   wrapper.add(model);
   scene.add(wrapper);
  }catch(error){
   console.warn('Não foi possível carregar '+asset.id+'; mantendo o modelo provisório.',error);
  }
 }));
}

export function createPlaceholderCharacter():THREE.Group{
 const root=new THREE.Group(),skin=mat(0xf0cdbb),hair=mat(0x39343f),cloth=mat(0xd8a3b2),dark=mat(0x514653);
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.62,5,12),cloth);torso.position.y=1.08;root.add(torso);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.31,20,16),skin);head.position.y=1.88;head.scale.set(.9,1.08,.88);root.add(head);
 const cap=new THREE.Mesh(new THREE.SphereGeometry(.33,20,14,0,Math.PI*2,0,Math.PI*.58),hair);cap.position.set(0,2,.015);root.add(cap);
 const fringe=new THREE.Mesh(new THREE.BoxGeometry(.49,.18,.19),hair);fringe.position.set(0,1.95,.23);root.add(fringe);
 for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.035,10,8),dark);eye.position.set(side*.11,1.91,.268);root.add(eye);const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.43,4,8),cloth);arm.position.set(side*.42,1.12,0);root.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.48,4,8),dark);leg.position.set(side*.16,.39,0);root.add(leg);}
 return root;
}