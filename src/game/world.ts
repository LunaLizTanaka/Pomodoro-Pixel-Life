import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export interface InteractableObject {
 id:'bed'|'desk'|'kitchen'|'sofa'|'phone'|'bathroom'|'plant';
 title:string;
 description:string;
 actions:string[];
 approach:[number,number];
}
export const INTERACTABLES:Record<InteractableObject['id'],InteractableObject>={
 bed:{id:'bed',title:'Cama',description:'Dormir e recuperar energia.',actions:['sleep'],approach:[-1.85,-.14]},
 desk:{id:'desk',title:'Escrivaninha',description:'Estudar ou praticar desenho.',actions:['study','draw'],approach:[2.78,-2.25]},
 kitchen:{id:'kitchen',title:'Cozinha',description:'Preparar um lanche.',actions:['snack'],approach:[-1.67,1.65]},
 sofa:{id:'sofa',title:'Sofá',description:'Sentar para descansar e relaxar.',actions:['relax'],approach:[-1.55,2.36]},
 phone:{id:'phone',title:'Mesa de centro / celular',description:'Conversar ou ouvir música.',actions:['chat','music'],approach:[.78,1.25]},
 bathroom:{id:'bathroom',title:'Banheiro',description:'Tomar banho e cuidar da higiene.',actions:['shower'],approach:[1.68,1.65]},
 plant:{id:'plant',title:'Planta',description:'Cuidar da planta e praticar jardinagem.',actions:['garden'],approach:[-2.27,.12]}
};
const colors={wall:0xf4e8e4,floor:0xd9c3b6,trim:0xb88f8d,pink:0xe7b9c5,rose:0xc9899b,cream:0xf8eee3,wood:0xb98f70,dark:0x795d50,green:0x829b80,blue:0x9ebdc7};
const mat=(color:number)=>new THREE.MeshStandardMaterial({color,roughness:.85});
function box(parent:THREE.Group,name:string,size:[number,number,number],pos:[number,number,number],color:number,id?:InteractableObject['id'],shadow=true){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),mat(color));mesh.name=name;mesh.position.set(...pos);mesh.castShadow=shadow;mesh.receiveShadow=true;if(id)mesh.userData.interaction=id;parent.add(mesh);return mesh;
}
export function createRoom(scene:THREE.Scene):THREE.Mesh{
 // Compact starter bedroom: dimensions and furniture positions are in metres.
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(7,6),mat(colors.floor));
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);

 const room=new THREE.Group();
 box(room,'Parede do fundo',[7,2.8,.18],[0,1.4,-3],colors.wall,undefined,false);
 box(room,'Parede esquerda',[.18,2.8,6],[-3.5,1.4,0],colors.wall,undefined,false);
 box(room,'Rodapé',[7,.12,.2],[0,.08,-2.88],colors.trim,undefined,false);
 box(room,'Janela',[1.65,1.15,.025],[-.55,1.95,-2.89],colors.blue,undefined,false);
 box(room,'Tapete',[2.7,.025,1.9],[.05,.02,.45],0xe8cbd1,undefined,false);
 scene.add(room);

 // Procedural fallbacks are intentionally kept while external/local GLBs load.
 const bed=new THREE.Group();bed.userData.fallbackFurniture='bed';
 box(bed,'Estrutura da cama',[1.78,.24,2.22],[-1.85,.18,-1.58],colors.dark,'bed');
 box(bed,'Colchão',[1.66,.22,2.12],[-1.85,.40,-1.58],colors.cream,'bed');
 box(bed,'Travesseiro',[1.1,.12,.42],[-1.85,.57,-2.36],colors.pink,'bed');
 box(bed,'Cobertor',[1.62,.08,1.12],[-1.85,.55,-1.25],colors.rose,'bed');
 scene.add(bed);

 const desk=new THREE.Group();desk.userData.fallbackFurniture='desk';
 box(desk,'Mesa',[1.4,.07,.7],[1.78,.71,-2.25],colors.wood,'desk');
 for(const x of [1.18,2.38])for(const z of [-2.52,-1.98])
  box(desk,'Pé da mesa',[.055,.68,.055],[x,.34,z],colors.dark,'desk');
 box(desk,'Cadeira',[.48,.12,.48],[1.78,.46,-1.32],colors.pink,'desk');
 box(desk,'Encosto da cadeira',[.48,.55,.08],[1.78,.72,-1.55],colors.pink,'desk');
 box(desk,'Notebook',[.48,.32,.04],[1.78,.9,-2.48],0x515c6c,'desk');
 scene.add(desk);

 const kitchen=new THREE.Group();kitchen.userData.fallbackFurniture='kitchen';
 box(kitchen,'Balcão',[1.15,.82,.62],[-2.55,.43,1.65],colors.cream,'kitchen');
 box(kitchen,'Tampo',[1.22,.07,.68],[-2.55,.86,1.65],colors.wood,'kitchen');
 scene.add(kitchen);

 const sofa=new THREE.Group();sofa.userData.fallbackFurniture='sofa';
 box(sofa,'Assento do sofá',[2.5,.38,.92],[0,.22,2.38],colors.rose,'sofa');
 box(sofa,'Encosto do sofá',[2.5,.72,.2],[0,.68,2.76],colors.pink,'sofa');
 box(sofa,'Braço esquerdo',[.22,.58,.92],[-1.14,.48,2.38],colors.pink,'sofa');
 box(sofa,'Braço direito',[.22,.58,.92],[1.14,.48,2.38],colors.pink,'sofa');
 scene.add(sofa);

 const phone=new THREE.Group();phone.userData.fallbackFurniture='phone';
 box(phone,'Mesa de centro',[1.0,.4,.58],[0,.2,1.25],colors.wood,'phone');
 box(phone,'Celular',[.14,.025,.25],[0,.415,1.25],0x424a58,'phone');
 scene.add(phone);

 const bathroom=new THREE.Group();bathroom.userData.fallbackFurniture='bathroom';
 box(bathroom,'Base do chuveiro',[1.1,.08,1.0],[2.55,.04,.28],colors.cream,'bathroom');
 box(bathroom,'Painel do chuveiro',[1.1,1.95,.07],[2.55,.98,-.2],colors.blue,'bathroom');
 box(bathroom,'Lateral do chuveiro',[.07,1.95,.95],[3.05,.98,.28],colors.blue,'bathroom');
 box(bathroom,'Pia',[.62,.68,.42],[2.55,.34,1.68],colors.cream,'bathroom');
 box(bathroom,'Tampo da pia',[.68,.07,.48],[2.55,.72,1.68],colors.blue,'bathroom');
 scene.add(bathroom);

 const plant=new THREE.Group();plant.userData.fallbackFurniture='plant';
 const pot=new THREE.Mesh(new THREE.CylinderGeometry(.16,.2,.32,12),mat(0xc28e7f));
 pot.position.set(-2.75,.16,.12);pot.castShadow=true;pot.userData.interaction='plant';plant.add(pot);
 for(let index=0;index<5;index++){
  const leaf=new THREE.Mesh(new THREE.SphereGeometry(.15,10,8),mat(colors.green));
  leaf.scale.set(.65,1.35,.65);
  leaf.position.set(-2.75+Math.cos(index*1.25)*.14,.43+(index%2)*.06,.12+Math.sin(index*1.25)*.13);
  leaf.castShadow=true;leaf.userData.interaction='plant';plant.add(leaf);
 }
 scene.add(plant);
 return floor;
}

export interface FurnitureRuntime{
 id:string;
 root:THREE.Group;
 mixer:THREE.AnimationMixer;
 clipNames:string[];
 update:(deltaSeconds:number)=>void;
 play:(clipName:string)=>boolean;
}

/**
 * CC0 functional test assets. The current set is realistic (not final Maxis Match art direction);
 * the Aline pastel/soft CC0 pack is documented as the preferred visual reference in the asset library.
 */
interface FurnitureAssetDefinition{
 id:string;
 url:string;
 position:[number,number,number];
 rotation:number;
 interaction?:string;
}
const DEFAULT_FURNITURE_ASSETS:FurnitureAssetDefinition[]=[
 {id:'bed',url:'https://cdn.3dassets.dev/assets/38770/v1/model.glb',position:[-1.85,0,-1.58],rotation:0,interaction:'bed'},
 {id:'desk',url:'https://cdn.3dassets.dev/assets/38795/v1/model.glb',position:[1.78,0,-2.25],rotation:0,interaction:'desk'},
 {id:'sofa',url:'https://cdn.3dassets.dev/assets/38778/v1/model.glb',position:[0,0,2.38],rotation:0,interaction:'sofa'},
 {id:'phone',url:'https://cdn.3dassets.dev/assets/38790/v1/model.glb',position:[0,0,1.25],rotation:0,interaction:'phone'}
];

interface CustomFurnitureCatalog{
 assets?:Array<{id?:string;file?:string;position?:[number,number,number];rotation?:number;interaction?:string}>;
}
async function loadCustomFurnitureOverrides():Promise<FurnitureAssetDefinition[]>{
 try{
  const response=await fetch(import.meta.env.BASE_URL+'assets/furniture/maxis-match/catalog.json');
  if(!response.ok)return [];
  const catalog=await response.json() as CustomFurnitureCatalog;
  if(!Array.isArray(catalog.assets))return [];
  return catalog.assets.flatMap(asset=>{
   if(!asset.id||!asset.file||asset.file.includes('..')||asset.file.startsWith('/')||asset.file.includes('://'))return [];
   const position=Array.isArray(asset.position)&&asset.position.length===3?asset.position:[0,0,0];
   return [{
    id:asset.id,
    url:import.meta.env.BASE_URL+'assets/furniture/maxis-match/'+asset.file,
    position:position as [number,number,number],
    rotation:Number.isFinite(asset.rotation)?Number(asset.rotation):0,
    interaction:asset.interaction
   }];
  });
 }catch{return [];}
}

/** Loads GLB/GLTF furniture, including embedded clips, and preserves procedural fallbacks. */
export async function loadFurnitureAssets(scene:THREE.Scene):Promise<FurnitureRuntime[]>{
 const loader=new GLTFLoader();
 const overrides=await loadCustomFurnitureOverrides();
 const overrideMap=new Map(overrides.map(asset=>[asset.id,asset]));
 const assets=DEFAULT_FURNITURE_ASSETS.map(asset=>overrideMap.get(asset.id)??asset);
 for(const asset of overrides)if(!DEFAULT_FURNITURE_ASSETS.some(base=>base.id===asset.id))assets.push(asset);
 const loaded:FurnitureRuntime[]=[];
 await Promise.all(assets.map(async asset=>{
  try{
   const gltf=await loader.loadAsync(asset.url);
   const model=gltf.scene;
   model.name='Móvel: '+asset.id;
   model.traverse(object=>{
    if(object instanceof THREE.Mesh){object.castShadow=true;object.receiveShadow=true;}
   });
   const wrapper=new THREE.Group();
   wrapper.name=asset.id;
   wrapper.position.set(...asset.position);
   wrapper.rotation.y=asset.rotation;
   if(asset.interaction)wrapper.userData.interaction=asset.interaction;
   wrapper.userData.furnitureId=asset.id;
   wrapper.add(model);
   const fallback=scene.children.find(child=>child.userData.fallbackFurniture===asset.id);
   if(fallback)scene.remove(fallback);
   scene.add(wrapper);
   const mixer=new THREE.AnimationMixer(model);
   const runtime:FurnitureRuntime={
    id:asset.id,
    root:wrapper,
    mixer,
    clipNames:gltf.animations.map(clip=>clip.name),
    update:(deltaSeconds:number)=>mixer.update(deltaSeconds),
    play:(clipName:string)=>{
     const clip=gltf.animations.find(candidate=>candidate.name.toLowerCase()===clipName.toLowerCase());
     if(!clip)return false;
     const action=mixer.clipAction(clip);
     action.reset();
     action.setLoop(THREE.LoopOnce,1);
     action.clampWhenFinished=true;
     action.play();
     return true;
    }
   };
   loaded.push(runtime);
  }catch(error){
   console.warn('Não foi possível carregar o móvel '+asset.id+'; mantendo o modelo provisório.',error);
  }
 }));
 return loaded;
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