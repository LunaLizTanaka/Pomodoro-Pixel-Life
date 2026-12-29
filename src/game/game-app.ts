import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {database} from './database';
import {ACTIVITIES,NEED_META,SKILL_META,advanceActivity,applyActivityEffects,createDefaultCharacter,createDefaultWorld,formatGameTime,restoreWorldAfterReload,startActivity,tickCharacter,tickWorld} from './simulation';
import {createPlaceholderCharacter,createRoom,loadFurnitureAssets,INTERACTABLES,type FurnitureRuntime,type InteractableObject} from './world';
import type {LoadedAvatar} from './vrm-loader';
import type {CharacterRecord,FurnitureAnchor,FurnitureInteractionId,FurniturePlacement,NeedState,SkillId,WorldState} from './types';
import {findNearestWalkablePoint,findPathAroundColliders,moveWithFurnitureCollisions,ROOM_WALK_BOUNDS,type Collider2D} from './collision';
import {clampFurnitureHeight,clampFurnitureLocalPosition,clampFurniturePosition,clampFurnitureScale,collectAttachedFurnitureIds,normalizeFurniturePlacements,normalizeFurnitureRotation} from './furniture-placement';
import {defaultAnchorHeight,getContainerSlots,getManifestAnchor,getManifestSlotDecoSize,getPlacementFootprint,getSlotCompatibility,normalizeCcAssetManifest,type CcAssetManifest, type ResolvedContainerSlot, type SlotCompatibility} from './cc-metadata';

const MAX_FILE_BYTES=100*1024*1024;

interface PlacedFurnitureRuntime { root: THREE.Group; model: THREE.Group; assetId: string; name: string; manifest: CcAssetManifest; }

export class GameApp{
 private canvas:HTMLCanvasElement;
 private scene=new THREE.Scene();
 private camera=new THREE.PerspectiveCamera(42,1,.1,100);
 private targetFollow=new THREE.Vector3();
 private renderer:THREE.WebGLRenderer;
 private controls:OrbitControls;
 private raycaster=new THREE.Raycaster();
 private pointer=new THREE.Vector2();
 private floor:THREE.Mesh;
 private actor=new THREE.Group();
 private targets:THREE.Object3D[]=[];
 private furniture=new Map<string,FurnitureRuntime>();
 private placedFurniture=new Map<string,PlacedFurnitureRuntime>();
 private selectedPlacedFurnitureId:string|null=null;
 private gltfLoader=new GLTFLoader();
 private character=createDefaultCharacter();
 private world:WorldState=createDefaultWorld();
 private avatar:LoadedAvatar|null=null;
 private avatarLoadToken=0;
 private characterSelectionToken=0;
 private selected:InteractableObject|null=null;
 private destination:THREE.Vector3|null=null;
 private movementPath:THREE.Vector3[]=[];
 private movementColliders:Collider2D[]=[];
 private pendingActivityId:string|null=null;
 private frame=0;
 private timer=0;
 private clock=new THREE.Clock();
 private persistenceReady=false;
 private disposed=false;
 private ticking=false;
 private dragStart:{x:number;y:number}|null=null;
 private buildMode=false;
 private buildModeWasPaused=false;
 private furnitureDeleteButtons=new Map<string,HTMLButtonElement>();

 constructor(){
  const canvas=document.getElementById('world-canvas');
  if(!(canvas instanceof HTMLCanvasElement))throw new Error('Canvas do mundo não encontrado.');
  this.canvas=canvas;
  this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
  this.controls=new OrbitControls(this.camera,canvas);
  this.scene.background=new THREE.Color(0xf3e8e4);
  this.scene.fog=new THREE.Fog(0xf3e8e4,17,35);
  this.camera.position.set(6.8,6.1,8.5);
  this.controls.target.set(0,.95,0);
  this.controls.enableDamping=true;this.controls.dampingFactor=.06;
  this.controls.minDistance=2.35;this.controls.maxDistance=14;this.controls.maxPolarAngle=Math.PI*.48;this.controls.update();
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
  this.scene.add(new THREE.HemisphereLight(0xfff5ef,0x9a8178,2.1));
  const sun=new THREE.DirectionalLight(0xffeddc,2.4);sun.position.set(-4,9,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);this.scene.add(sun);
  this.floor=createRoom(this.scene);
  this.scene.traverse(object=>{if(object.userData.interaction)this.targets.push(object);});
  this.actor.add(createPlaceholderCharacter());this.actor.position.set(0,0,.35);this.scene.add(this.actor);
  this.bindEvents();this.resize();this.drawNeeds();this.drawSkills();this.drawTime();this.drawActions();
  this.animate();
 }

 async initialize():Promise<void>{
  // Remote GLBs are enhancements, never a prerequisite for showing the local room.
  void this.loadOptionalFurnitureAssets();
  try{
   await database.open();this.persistenceReady=true;
   const storedWorld=await database.world.get('main');
   this.world=storedWorld
    ?{...restoreWorldAfterReload(storedWorld),placedFurniture:normalizeFurniturePlacements(storedWorld.placedFurniture)}
    :createDefaultWorld();
   await database.world.put(this.world);
   for(const id of this.world.hiddenDefaultFurniture??[])this.removeDefaultFurnitureFromScene(id);
   await this.restorePlacedFurniture();
   this.drawRoomFurniture();
   const records=await database.characters.orderBy('createdAt').toArray();
   this.fillCharacterSelect(records);
   const active=records.find(item=>item.id===this.world.activeCharacterId)??records[0];
   if(active)await this.setCharacter(active);
   else{
    this.el('active-character-name').textContent=this.character.name;
    this.el('character-file-status').textContent='Avatar demonstrativo · importe um VRM';
   }
   this.syncTimeControls();this.say('Salvamento local conectado.');
  }catch(error){
   this.say('Armazenamento local indisponível: '+this.errorText(error),true);
   this.el('save-status-text').textContent='Armazenamento local indisponível';
  }
  this.timer=window.setInterval(()=>void this.tick(),1000);
 }

 private async loadOptionalFurnitureAssets():Promise<void>{
  try{
   const loaded=await loadFurnitureAssets(this.scene);
   if(this.disposed){
    for(const runtime of loaded){
     this.scene.remove(runtime.root);
     runtime.mixer.stopAllAction();
     runtime.root.traverse(object=>{
      if(!(object instanceof THREE.Mesh))return;
      object.geometry.dispose();
      for(const material of (Array.isArray(object.material)?object.material:[object.material])){
       for(const value of Object.values(material))if(value instanceof THREE.Texture)value.dispose();
       material.dispose();
      }
     });
    }
    return;
   }
   for(const runtime of loaded){
    if((this.world.hiddenDefaultFurniture??[]).includes(runtime.id)){
     this.scene.remove(runtime.root);
     runtime.mixer.stopAllAction();
     runtime.root.traverse(object=>{
      if(!(object instanceof THREE.Mesh))return;
      object.geometry.dispose();
      for(const material of (Array.isArray(object.material)?object.material:[object.material])){
       for(const value of Object.values(material))if(value instanceof THREE.Texture)value.dispose();
       material.dispose();
      }
     });
     continue;
    }
    this.furniture.set(runtime.id,runtime);
   }
   this.refreshTargets();
   this.drawRoomFurniture();
  }catch(error){
   // Procedural furniture remains in place if a remote model fails.
   console.warn('Os móveis 3D opcionais não foram carregados; mantendo o ambiente local.',error);
  }
 }

 private el<T extends HTMLElement>(id:string):T{
  const node=document.getElementById(id);
  if(!node)throw new Error('Elemento ausente: #'+id);
  return node as T;
 }

 private bindEvents():void{
  window.addEventListener('resize',this.onResize);
  window.addEventListener('ppl:place-cc-asset',this.onPlaceCcAsset);
  window.addEventListener('ppl:delete-cc-asset',this.onDeleteCcAsset);
  this.canvas.addEventListener('pointerdown',this.onPointerDown);
  this.canvas.addEventListener('pointerup',this.onPointerUp);
  this.el('save-character-button').addEventListener('click',()=>void this.saveCharacter());
  this.el('build-mode-toggle').addEventListener('click',()=>this.toggleBuildMode());
  this.el('close-object-menu').addEventListener('click',()=>{this.selected=null;this.drawActions();});
  document.querySelectorAll<HTMLButtonElement>('[data-room-dx],[data-room-dz]').forEach(button=>{
   button.addEventListener('click',()=>this.moveSelectedFurniture(
    Number(button.dataset.roomDx)||0,Number(button.dataset.roomDz)||0
   ));
  });
  document.querySelectorAll<HTMLButtonElement>('[data-room-rotate]').forEach(button=>{
   button.addEventListener('click',()=>this.rotateSelectedFurniture(Number(button.dataset.roomRotate)||0));
  });
  this.el('room-furniture-remove').addEventListener('click',()=>void this.removeSelectedFurniture());
  this.el<HTMLSelectElement>('room-furniture-interaction').addEventListener('change',event=>
   void this.setSelectedFurnitureInteraction((event.currentTarget as HTMLSelectElement).value)
  );
  this.el<HTMLSelectElement>('room-furniture-anchor').addEventListener('change',event=>
   void this.setSelectedFurnitureAnchor((event.currentTarget as HTMLSelectElement).value)
  );
  this.el<HTMLInputElement>('room-furniture-height').addEventListener('change',event=>
   this.setSelectedFurnitureHeight(Number((event.currentTarget as HTMLInputElement).value))
  );
  this.el<HTMLInputElement>('room-furniture-scale').addEventListener('change',event=>
   this.scaleSelectedFurniture(Number((event.currentTarget as HTMLInputElement).value))
  );
  this.el<HTMLSelectElement>('character-select').addEventListener('change',event=>{
   const id=(event.currentTarget as HTMLSelectElement).value;if(id)void this.selectCharacter(id);
  });
  this.el('pause-button').addEventListener('click',()=>{
   this.world={...this.world,paused:!this.world.paused};this.syncTimeControls();this.drawActions();void this.saveWorld();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach(button=>{
   button.addEventListener('click',()=>{
    const speed=Number(button.dataset.speed);
    if(speed===1||speed===2||speed===4){this.world={...this.world,speed};this.syncTimeControls();void this.saveWorld();}
   });
  });
 }

 private onResize=():void=>this.resize();
 private onPlaceCcAsset=(event:Event):void=>{
  const detail=(event as CustomEvent<{assetId?:string;name?:string}>).detail;
  if(detail?.assetId)void this.placeCcAsset(detail.assetId,detail.name||'Móvel personalizado');
 };
 private onDeleteCcAsset=(event:Event):void=>{
  const detail=(event as CustomEvent<{assetId?:string;placementIds?:string[]}>).detail;
  if(!detail?.assetId)return;
  const roots=new Set(detail.placementIds??[]);
  for(const placement of this.world.placedFurniture??[]){
   if(placement.assetId===detail.assetId)roots.add(placement.id);
  }
  const ids=this.collectFurnitureRemovalIds(roots);
  this.disposePlacedFurniture(ids);
  this.world={
   ...this.world,
   placedFurniture:(this.world.placedFurniture??[]).filter(item=>
    !ids.has(item.id)&&item.assetId!==detail.assetId
   ),
   updatedAt:Date.now()
  };
  if(this.selectedPlacedFurnitureId&&ids.has(this.selectedPlacedFurnitureId)){
   this.selectedPlacedFurnitureId=null;this.selected=null;this.pendingActivityId=null;this.clearMovement();this.drawActions();
  }
  this.refreshTargets();this.drawRoomFurniture();void this.saveWorld();
  this.say('Móvel excluído da biblioteca; os objetos encaixados nele também foram removidos do cômodo.');
 };
 private onPointerDown=(event:PointerEvent):void=>{this.dragStart={x:event.clientX,y:event.clientY};};
 private onPointerUp=(event:PointerEvent):void=>{
  const start=this.dragStart;this.dragStart=null;
  if(!start||event.button!==0||Math.hypot(event.clientX-start.x,event.clientY-start.y)>5)return;
  const rect=this.canvas.getBoundingClientRect();
  this.pointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
  this.raycaster.setFromCamera(this.pointer,this.camera);
  const hit=this.raycaster.intersectObjects(this.targets,true).find(item=>
   this.getInteraction(item.object)||this.getPlacedFurnitureId(item.object)
  );
  if(hit){
   const placedId=this.getPlacedFurnitureId(hit.object);
   if(placedId){
    const placement=this.world.placedFurniture?.find(item=>item.id===placedId);
    if(!placement)return;
    this.selectPlacedFurniture(placement);
    this.drawActions();this.drawRoomFurniture();
    this.say(placement.interaction
     ?placement.name+' selecionado. Escolha uma ação ou edite o móvel na lateral.'
     :'Móvel personalizado selecionado. Configure uma interação ou edite o móvel na lateral.');
    return;
   }
   const id=this.getInteraction(hit.object);if(!id)return;
   this.selectedPlacedFurnitureId=null;
   this.selected=INTERACTABLES[id];
   if(this.buildMode){
    this.clearMovement();this.pendingActivityId=null;
    this.drawActions();this.say(this.selected.title+' selecionado no modo Construção.');
    return;
   }
   this.pendingActivityId=null;
   this.drawRoomFurniture();
   const approach={x:this.selected.approach[0],z:this.selected.approach[1]};
   if(!this.planMovementTo(approach)){
    this.drawActions();
    this.say('Não encontrei um caminho livre até este móvel. Verifique o espaço ao redor dele.',true);
    return;
   }
   this.drawActions();this.say(this.selected.title+' selecionado. Escolha uma ação no menu.');return;
  }
  const ground=this.raycaster.intersectObject(this.floor,false)[0];
  if(ground){
   this.pendingActivityId=null;this.selectedPlacedFurnitureId=null;
   if(this.buildMode){
    this.clearMovement();this.selected=null;this.drawActions();this.drawRoomFurniture();return;
   }
   const desired={x:THREE.MathUtils.clamp(ground.point.x,ROOM_WALK_BOUNDS.minX,ROOM_WALK_BOUNDS.maxX),z:THREE.MathUtils.clamp(ground.point.z,ROOM_WALK_BOUNDS.minZ,ROOM_WALK_BOUNDS.maxZ)};
   this.selected=null;
   if(!this.planMovementTo(desired)){
    this.drawActions();
    this.say('Não há passagem livre até esse ponto. Tente tocar em outra área do cômodo.',true);
    return;
   }
   this.drawActions();this.drawRoomFurniture();
  }
 };

 private getInteraction(object:THREE.Object3D):InteractableObject['id']|null{
  for(let node:THREE.Object3D|null=object;node;node=node.parent){
   const id=node.userData.interaction as InteractableObject['id']|undefined;
   if(id&&id in INTERACTABLES)return id;
  }
  return null;
 }

 private getPlacedFurnitureId(object:THREE.Object3D):string|null{
  for(let node:THREE.Object3D|null=object;node;node=node.parent){
   const id=node.userData.ccPlacedFurnitureId;
   if(typeof id==='string')return id;
  }
  return null;
 }

 private refreshTargets():void{
  this.targets=[];
  this.scene.traverse(object=>{
   if(object.userData.interaction||object.userData.ccPlacedFurnitureId)this.targets.push(object);
  });
 }

 private getCurrentColliders():Collider2D[]{
  // Floor collision uses the TS4 placement footprint when present; wall and
  // ceiling decor never blocks the Sim's walking surface.
  const result:Collider2D[]=[];
  const addCollider=(id:string,root:THREE.Object3D):void=>{
   root.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(root);
   if(bounds.isEmpty())return;
   const min=bounds.min,max=bounds.max;
   if(![min.x,max.x,min.z,max.z].every(Number.isFinite)||
      max.x-min.x<0.04||max.z-min.z<0.04)return;
   result.push({id,minX:min.x,maxX:max.x,minZ:min.z,maxZ:max.z});
  };
  const addFootprint=(id:string,root:THREE.Group,footprint:NonNullable<ReturnType<typeof getPlacementFootprint>>):void=>{
   root.updateMatrixWorld(true);
   const points=footprint.points.map(([x,z])=>root.localToWorld(new THREE.Vector3(x,0,z)));
   const xs=points.map(point=>point.x),zs=points.map(point=>point.z);
   const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
   if(![minX,maxX,minZ,maxZ].every(Number.isFinite)||maxX-minX<0.04||maxZ-minZ<0.04)return;
   result.push({id,minX,maxX,minZ,maxZ});
  };
  for(const [id,item] of this.furniture)addCollider('default-'+id,item.root);
  for(const [id,item] of this.placedFurniture){
   const placement=this.world.placedFurniture?.find(candidate=>candidate.id===id);
   if(placement?.parentFurnitureId)continue; // surface decor inherits the container's footprint
   const anchor=placement?.anchor??item.manifest.anchor??'floor';
   if(anchor!=='floor')continue;
   const footprint=getPlacementFootprint(item.manifest);
   if(footprint)addFootprint('cc-'+id,item.root,footprint);
   else addCollider('cc-'+id,item.root);
  }
  return result;
 }

 private async restorePlacedFurniture():Promise<void>{
  const pending=[...(this.world.placedFurniture??[])];
  const restored=new Map<string,FurniturePlacement>();
  while(pending.length){
   const readyIndex=pending.findIndex(placement=>
    !placement.parentFurnitureId||this.placedFurniture.has(placement.parentFurnitureId)
   );
   if(readyIndex<0){
    // A missing/corrupt parent must not prevent the rest of the local room
    // from loading. Detach unresolved children and keep their saved position.
    const orphan=pending.shift()!;
    const detached={...orphan};
    delete detached.parentFurnitureId;
    delete detached.parentSlotResourceKey;
    delete detached.parentSlotIndex;
    delete detached.slotRotationRows;
    try{
     await this.loadPlacedFurnitureRuntime(detached);
     restored.set(orphan.id,detached);
    }catch(error){console.warn('Móvel personalizado não pôde ser restaurado: '+orphan.name,error);}
    continue;
   }
   const [placement]=pending.splice(readyIndex,1);
   try{
    const loaded=await this.loadPlacedFurnitureRuntime(placement);
    if(loaded)restored.set(placement.id,placement);
   }catch(error){console.warn('Móvel personalizado não pôde ser restaurado: '+placement.name,error);}
  }
  if(restored.size){
   this.world={
    ...this.world,
    placedFurniture:(this.world.placedFurniture??[]).map(item=>restored.get(item.id)??item)
   };
   await this.saveWorld();
  }
  this.refreshTargets();
 }

 private applyFurnitureAnchor(model:THREE.Group,anchor:FurnitureAnchor):void{
  // Keep the source X/Z pivot intact: FTPT and RSLT coordinates are expressed
  // relative to the object's origin. Only the vertical origin is adapted.
  model.position.y=0;model.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(model);
  if(bounds.isEmpty())return;
  if(anchor==='floor')model.position.y=-bounds.min.y;
  else if(anchor==='ceiling')model.position.y=-bounds.max.y;
  else model.position.y=-(bounds.min.y+bounds.max.y)*.5;
  model.updateMatrixWorld(true);
 }

 private applyPlacementRotation(root:THREE.Group,placement:FurniturePlacement,parent?:PlacedFurnitureRuntime):void{
  if(placement.worldRotationQuaternion?.length===4){
   root.quaternion.fromArray(placement.worldRotationQuaternion);
   root.rotateY(placement.rotation);
  }else if(placement.slotRotationRows?.length===9){
   const r=placement.slotRotationRows;
   const matrix=new THREE.Matrix4().set(
    r[0],r[1],r[2],0,
    r[3],r[4],r[5],0,
    r[6],r[7],r[8],0,
    0,0,0,1
   );
   const slotRotation=new THREE.Quaternion().setFromRotationMatrix(matrix);
   root.quaternion.copy(parent?.model.quaternion??new THREE.Quaternion()).multiply(slotRotation);
   root.rotateY(placement.rotation);
  }else root.rotation.y=placement.rotation;
 }

 private async loadPlacedFurnitureRuntime(placement:FurniturePlacement):Promise<boolean>{
  const record=await database.ccAssets.get(placement.assetId);
  if(!record)return false;
  const objectUrl=URL.createObjectURL(record.glb);
  let gltf;
  try{gltf=await this.gltfLoader.loadAsync(objectUrl);}
  finally{URL.revokeObjectURL(objectUrl);}
  const model=gltf.scene;
  const bounds=new THREE.Box3().setFromObject(model);
  const size=bounds.getSize(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(Number.isFinite)||Math.max(size.x,size.y,size.z)<=0){
   throw new Error('O GLB não contém uma malha com dimensões válidas.');
  }
  const manifest=normalizeCcAssetManifest(record.manifest);
  const anchor=placement.anchor??getManifestAnchor(manifest);
  this.applyFurnitureAnchor(model,anchor);
  model.traverse(object=>{
   if(object instanceof THREE.Mesh){object.castShadow=true;object.receiveShadow=true;}
  });
  const parent=placement.parentFurnitureId
   ?this.placedFurniture.get(placement.parentFurnitureId)
   :undefined;
  const root=new THREE.Group();
  const y=Number.isFinite(placement.y)
   ?(placement.parentFurnitureId?(placement.y as number):clampFurnitureHeight(placement.y as number))
   :defaultAnchorHeight(anchor);
  const z=anchor==='wall'&&placement.anchor===undefined?-2.78:placement.z;
  root.name=placement.name;root.position.set(placement.x,y,z);
  root.scale.setScalar(placement.scale??1);
  root.userData.ccPlacedFurnitureId=placement.id;
  this.applyPlacementRotation(root,placement,parent);
  root.add(model);
  if(parent)parent.root.add(root);else this.scene.add(root);
  this.placedFurniture.set(placement.id,{root,model,assetId:placement.assetId,name:placement.name,manifest});
  return true;
 }

 private findAvailableContainerSlot(
  parentId:string,parent:PlacedFurnitureRuntime,itemManifest:CcAssetManifest
 ):{slot:ResolvedContainerSlot|null;compatibility:SlotCompatibility|null;hasSlots:boolean}{
  const occupied=new Set((this.world.placedFurniture??[])
   .filter(item=>item.parentFurnitureId===parentId&&item.parentSlotResourceKey!==undefined&&item.parentSlotIndex!==undefined)
   .map(item=>item.parentSlotResourceKey+':'+item.parentSlotIndex));
  const slots=getContainerSlots(parent.manifest);
  let lastFailure:SlotCompatibility|null=null;
  let hasFreeSlot=false;
  for(const slot of slots){
   if(occupied.has(slot.resourceKeyId+':'+slot.slotIndex))continue;
   hasFreeSlot=true;
   const compatibility=getSlotCompatibility(slot,itemManifest);
   if(compatibility.compatible)return {slot,compatibility,hasSlots:true};
   lastFailure=compatibility;
  }
  if(!hasFreeSlot&&slots.length>0)lastFailure={compatible:false,reason:'slot-size-too-small'};
  return {slot:null,compatibility:lastFailure,hasSlots:slots.length>0};
 }

 private async placeCcAsset(assetId:string,name:string):Promise<void>{
  if(!this.persistenceReady){this.say('O armazenamento local ainda não está pronto.',true);return;}
  if(this.placedFurniture.size>=100){this.say('O cômodo atingiu o limite de 100 móveis personalizados.',true);return;}
  try{
   const record=await database.ccAssets.get(assetId);
   if(!record){this.say('Este modelo não está mais na Biblioteca de CC. Importe ou converta o pacote novamente.',true);return;}
   const manifest=normalizeCcAssetManifest(record.manifest);
   const anchor=getManifestAnchor(manifest);
   const selectedParentId=this.selectedPlacedFurnitureId;
   const parent=selectedParentId?this.placedFurniture.get(selectedParentId):undefined;
   const slotSearch=selectedParentId&&parent
    ?this.findAvailableContainerSlot(selectedParentId,parent,manifest)
    :null;
   const containerSlot=slotSearch?.slot??null;
   const compatibility=slotSearch?.compatibility;
   const index=this.placedFurniture.size;
   const gridSlot=clampFurniturePosition(-.95+(index%4)*.62,-.45+(Math.floor(index/4)%4)*.62);
   let x=gridSlot.x;
   let y=defaultAnchorHeight(anchor);
   let z=anchor==='wall'?-2.78:gridSlot.z;
   if(containerSlot&&parent){
    // RSLT positions are relative to the source model origin. Convert once
    // into the containing furniture root's local frame and persist that value.
    parent.model.updateMatrix();
    const localPosition=new THREE.Vector3(...containerSlot.position).applyMatrix4(parent.model.matrix);
    x=localPosition.x;y=localPosition.y;z=localPosition.z;
   }
   const placement:FurniturePlacement={
    id:crypto.randomUUID(),assetId,name:name.slice(0,180),
    x,y,z,rotation:0,scale:1,anchor,
    ...(containerSlot&&selectedParentId?{
     parentFurnitureId:selectedParentId,
     parentSlotResourceKey:containerSlot.resourceKeyId,
     parentSlotIndex:containerSlot.slotIndex,
     slotRotationRows:containerSlot.rotationRows,
     parentSlotDirectionLocked:containerSlot.slotDirectionLocked,
     ...(compatibility?.mode?{parentSlotMatchMode:compatibility.mode}:{}),
     parentSlotTypeSet:containerSlot.slotTypeSet,
     parentSlotClientOnlyParenting:containerSlot.clientOnlyParenting,
     parentSlotForceFullFootprintChecks:containerSlot.forceFullFootprintChecks
    }: {})
   };
   const loaded=await this.loadPlacedFurnitureRuntime(placement);
   if(!loaded){this.say('Este modelo não está mais na Biblioteca de CC. Importe ou converta o pacote novamente.',true);return;}
   this.world={...this.world,placedFurniture:[...(this.world.placedFurniture??[]),placement],updatedAt:Date.now()};
   this.selectedPlacedFurnitureId=containerSlot&&selectedParentId?selectedParentId:placement.id;
   this.refreshTargets();this.drawRoomFurniture();this.drawActions();
   await this.saveWorld();
   if(containerSlot&&parent){
    this.say(name+' foi encaixado em '+parent.name+
     (compatibility?.mode==='explicit-type'?' por compatibilidade de SlotTypeSet.':' por tamanho em um slot de decoração genérica.')+
     (compatibility?.forceFullFootprintChecks?' O conjunto original solicita validação completa de footprint; essa regra ainda está em implementação.':'')+
     ' O recipiente continua selecionado para adicionar outras decorações.');
   }else if(parent&&slotSearch?.hasSlots){
    const missingId=compatibility?.reason==='type-set-unresolved'
      ?' O conjunto do objeto '+(compatibility.itemSlotTypeSet??'')+' não foi encontrado no pacote nem na tabela-base.'
      :compatibility?.reason==='slot-type-unresolved'
       ?' O conjunto do slot '+(compatibility.parentSlotTypeSet??'')+' ainda não foi resolvido.'
       :compatibility?.reason==='type-set-mismatch'
        ?' Os tipos do conjunto do objeto e do slot não têm correspondência.'
        :' Nenhum slot livre satisfaz as regras atuais.';
    this.say('Não foi possível confirmar um encaixe compatível em '+parent.name+'.'+missingId+' O objeto foi colocado separadamente, sem um encaixe presumido.');
   }else if(parent){
    this.say(parent.name+' não possui slots de superfície RSLT disponíveis neste pacote. O objeto foi colocado separadamente no cômodo.');
   }else{
    this.say(name+' foi colocado usando a categoria de posicionamento '+anchor+'.');
   }
  }catch(error){this.say('Não foi possível colocar o móvel: '+this.errorText(error),true);}
 }

 private drawRoomFurniture():void{
  const list=this.el<HTMLDivElement>('room-furniture-list');
  const controls=this.el<HTMLDivElement>('room-furniture-controls');
  const selectedLabel=this.el<HTMLElement>('room-furniture-selected');
  const interactionSelect=this.el<HTMLSelectElement>('room-furniture-interaction');
  const anchorSelect=this.el<HTMLSelectElement>('room-furniture-anchor');
  const heightInput=this.el<HTMLInputElement>('room-furniture-height');
  const heightValue=this.el<HTMLElement>('room-furniture-height-value');
  const scaleInput=this.el<HTMLInputElement>('room-furniture-scale');
  const scaleValue=this.el<HTMLElement>('room-furniture-scale-value');
  const detachButton=this.el<HTMLButtonElement>('room-furniture-detach');
  list.replaceChildren();
  const placements=this.world.placedFurniture??[];
  if(placements.length===0){
   const note=document.createElement('small');note.className='helper-text';
   note.textContent='O cômodo está vazio. Escolha um modelo na Biblioteca para começar a decorar.';
   list.append(note);
  }
  this.el<HTMLDivElement>('furniture-delete-overlay').replaceChildren();
  this.furnitureDeleteButtons.clear();
  for(const placement of placements){
   const card=document.createElement('article');
   card.className='cc-result-item room-furniture-item'+(placement.id===this.selectedPlacedFurnitureId?' is-selected':'');
   const title=document.createElement('strong');title.textContent=placement.name;
   const detail=document.createElement('small');
   const runtime=this.placedFurniture.get(placement.id);
   const anchor=placement.anchor??runtime?.manifest.anchor??'floor';
   const parentPlacement=placement.parentFurnitureId
    ?placements.find(item=>item.id===placement.parentFurnitureId)
    :undefined;
   const surfaceSlots=runtime?getContainerSlots(runtime.manifest).length:0;
   detail.textContent=runtime
    ?(parentPlacement?'Encaixado em '+parentPlacement.name+' · slot '+((placement.parentSlotIndex??0)+1)
      :'Colocação: '+anchor+' · x '+placement.x.toFixed(2)+' · z '+placement.z.toFixed(2)+
       (surfaceSlots?' · '+surfaceSlots+' slot(s) de superfície':''))
    :'Modelo não disponível na biblioteca local.';
   const select=document.createElement('button');select.type='button';select.className='room-furniture-select';
   select.textContent=placement.id===this.selectedPlacedFurnitureId?'Selecionado':'Editar móvel';
   select.addEventListener('click',()=>{
    this.selectPlacedFurniture(placement);
    this.drawRoomFurniture();this.drawActions();
   });
   const remove=document.createElement('button');remove.type='button';remove.className='room-furniture-inline-delete';remove.textContent='×';remove.title='Excluir móvel do cômodo';remove.setAttribute('aria-label','Excluir '+placement.name+' do cômodo');
   remove.addEventListener('click',()=>{this.selectedPlacedFurnitureId=placement.id;void this.removeSelectedFurniture();});
   card.append(title,detail,select,remove);list.append(card);
  }
  const current=placements.find(item=>item.id===this.selectedPlacedFurnitureId);
  controls.hidden=!current;selectedLabel.textContent=current?current.name:'';
  detachButton.hidden=!current?.parentFurnitureId;
  interactionSelect.value=current?.interaction??'';
  const selectedRuntime=current?this.placedFurniture.get(current.id):undefined;
  anchorSelect.value=current?(current.anchor??selectedRuntime?.manifest.anchor??'floor'):'floor';
  const selectedAnchor=anchorSelect.value as FurnitureAnchor;
  const height=current?(Number.isFinite(current.y)?(current.y as number):defaultAnchorHeight(selectedAnchor)):0;
  heightInput.value=String(height);heightValue.textContent=height.toFixed(2);
  const scale=current?.scale??1;
  scaleInput.value=String(scale);scaleValue.textContent=Math.round(scale*100)+'%';
 }

 private async saveFurniturePlacements(placements:FurniturePlacement[]):Promise<void>{
  this.world={...this.world,placedFurniture:normalizeFurniturePlacements(placements),updatedAt:Date.now()};
  this.drawRoomFurniture();await this.saveWorld();
 }

 private getPlacedApproach(placement:FurniturePlacement):[number,number]{
  const runtime=this.placedFurniture.get(placement.id);
  if(!runtime)return [placement.x,Math.min(2.55,placement.z+.55)];
  runtime.root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(runtime.root);
  return [
   THREE.MathUtils.clamp(bounds.getCenter(new THREE.Vector3()).x,-3.1,3.1),
   THREE.MathUtils.clamp(bounds.max.z+.38,-2.6,2.6)
  ];
 }

 private selectPlacedFurniture(placement:FurniturePlacement):void{
  this.selectedPlacedFurnitureId=placement.id;
  this.selected=placement.interaction?{
   ...INTERACTABLES[placement.interaction],
   title:placement.name,
   description:INTERACTABLES[placement.interaction].description+' Interação atribuída a este móvel personalizado.',
   approach:this.getPlacedApproach(placement)
  }:null;
  this.pendingActivityId=null;
 }

 private async setSelectedFurnitureAnchor(value:string):Promise<void>{
  const current=this.world.placedFurniture?.find(item=>item.id===this.selectedPlacedFurnitureId);
  const runtime=current?this.placedFurniture.get(current.id):undefined;
  if(!current||!runtime)return;
  if(current.parentFurnitureId){
   this.say('Este objeto está encaixado em outro móvel. Remova-o do slot antes de alterar sua âncora.',true);
   return;
  }
  const allowed: FurnitureAnchor[]=['floor','wall','ceiling','surface'];
  if(!allowed.includes(value as FurnitureAnchor))return;
  const anchor=value as FurnitureAnchor;
  this.applyFurnitureAnchor(runtime.model,anchor);
  const y=defaultAnchorHeight(anchor);
  const z=anchor==='wall'?-2.78:current.z;
  runtime.root.position.set(current.x,y,z);
  const updated=(this.world.placedFurniture??[]).map(item=>
   item.id===current.id?{...item,anchor,y,z}:item
  );
  await this.saveFurniturePlacements(updated);
  this.refreshTargets();this.drawActions();
  this.say('Ponto de colocação atualizado: '+anchor+'. Ajuste a altura para alinhar o objeto.');
 }

 private setSelectedFurnitureHeight(value:number):void{
  const current=this.world.placedFurniture?.find(item=>item.id===this.selectedPlacedFurnitureId);
  const runtime=current?this.placedFurniture.get(current.id):undefined;
  if(!current||!runtime)return;
  const y=current.parentFurnitureId?Math.max(-10,Math.min(10,value)):clampFurnitureHeight(value);
  runtime.root.position.y=y;
  this.el<HTMLElement>('room-furniture-height-value').textContent=y.toFixed(2);
  void this.saveFurniturePlacements((this.world.placedFurniture??[]).map(item=>
   item.id===current.id?{...item,y}:item
  ));
 }

 private async setSelectedFurnitureInteraction(value:string):Promise<void>{
  const current=this.world.placedFurniture?.find(item=>item.id===this.selectedPlacedFurnitureId);
  if(!current)return;
  const interaction=value&&value in INTERACTABLES?value as FurnitureInteractionId:undefined;
  const updated=(this.world.placedFurniture??[]).map(item=>{
   if(item.id!==current.id)return item;
   const next={...item};
   if(interaction)next.interaction=interaction;
   else delete next.interaction;
   return next;
  });
  const selected=updated.find(item=>item.id===current.id);
  if(selected)this.selectPlacedFurniture(selected);
  await this.saveFurniturePlacements(updated);this.drawActions();
  this.say(interaction?'Interação do móvel atualizada.':'Móvel definido como decoração.');
 }

 private scaleSelectedFurniture(value:number):void{
  const current=this.world.placedFurniture?.find(item=>item.id===this.selectedPlacedFurnitureId);
  if(!current)return;
  const scale=clampFurnitureScale(value);
  const runtime=this.placedFurniture.get(current.id);
  if(runtime)runtime.root.scale.setScalar(scale);
  this.el<HTMLElement>('room-furniture-scale-value').textContent=Math.round(scale*100)+'%';
  void this.saveFurniturePlacements((this.world.placedFurniture??[]).map(item=>
   item.id===current.id?{...item,scale}:item
  ));
 }

 private moveSelectedFurniture(dx:number,dz:number):void{
  const current=this.world.placedFurniture?.find(item=>item.id===this.selectedPlacedFurnitureId);
  const runtime=current?this.placedFurniture.get(current.id):undefined;
  if(!current||!runtime)return;
  const position=current.parentFurnitureId
   ?clampFurnitureLocalPosition(current.x+dx,current.z+dz)
   :clampFurniturePosition(current.x+dx,current.anchor==='wall'||runtime.manifest.anchor==='wall'?-2.78:current.z+dz);
  runtime.root.position.x=position.x;
  if(current.parentFurnitureId||current.anchor!=='wall'&&runtime.manifest.anchor!=='wall')runtime.root.position.z=position.z;
  void this.saveFurniturePlacements((this.world.placedFurniture??[]).map(item=>
   item.id===current.id?{...item,x:position.x,z:position.z}:item
  ));
 }

 private rotateSelectedFurniture(amount:number):void{
  const current=this.world.placedFurniture?.find(item=>item.id===this.selectedPlacedFurnitureId);
  const runtime=current?this.placedFurniture.get(current.id):undefined;
  if(!current||!runtime)return;
  if(current.parentFurnitureId&&current.parentSlotDirectionLocked){
   this.say('A orientação deste slot está bloqueada pelo móvel recipiente.',true);
   return;
  }
  const rotation=normalizeFurnitureRotation(current.rotation+amount);
  this.applyPlacementRotation(runtime.root,{...current,rotation},
   current.parentFurnitureId?this.placedFurniture.get(current.parentFurnitureId):undefined);
  void this.saveFurniturePlacements((this.world.placedFurniture??[]).map(item=>
   item.id===current.id?{...item,rotation}:item
  ));
 }

 private removeDefaultFurnitureFromScene(id:string):void{
  const runtime=this.furniture.get(id);
  if(runtime){this.scene.remove(runtime.root);runtime.mixer.stopAllAction();runtime.root.traverse(object=>{if(!(object instanceof THREE.Mesh))return;object.geometry.dispose();for(const material of (Array.isArray(object.material)?object.material:[object.material])){for(const value of Object.values(material))if(value instanceof THREE.Texture)value.dispose();material.dispose();}});this.furniture.delete(id);}
  const fallback=this.scene.children.find(object=>object.userData.fallbackFurniture===id);
  if(fallback)this.scene.remove(fallback);
 }

 private async removeDefaultFurniture(id:string):Promise<void>{
  const hidden=new Set(this.world.hiddenDefaultFurniture??[]);if(hidden.has(id))return;
  this.removeDefaultFurnitureFromScene(id);hidden.add(id);
  if(this.selected?.id===id){
   this.selected=null;this.clearMovement();this.pendingActivityId=null;
   const current=this.world.currentActivity;
   if(current&&INTERACTABLES[id].actions.includes(current.id)){
    const updated:WorldState={...this.world};
    delete updated.currentActivity;
    this.world=updated;
   }
  }
  this.world={...this.world,hiddenDefaultFurniture:[...hidden],updatedAt:Date.now()};
  this.refreshTargets();this.drawRoomFurniture();this.drawActions();await this.saveWorld();
  this.say('Móvel padrão removido do cômodo.');
 }

 private collectFurnitureRemovalIds(roots:Iterable<string>):Set<string>{
  return collectAttachedFurnitureIds(this.world.placedFurniture??[],roots);
 }

 private disposePlacedFurniture(ids:Set<string>):void{
  const runtimes=[...ids].map(id=>this.placedFurniture.get(id)).filter(
   (runtime):runtime is PlacedFurnitureRuntime=>!!runtime
  );
  // Detach roots first so parent traversal cannot dispose a child twice.
  for(const runtime of runtimes)runtime.root.parent?.remove(runtime.root);
  const geometries=new Set<THREE.BufferGeometry>();
  const materials=new Set<THREE.Material>();
  const textures=new Set<THREE.Texture>();
  for(const runtime of runtimes){
   runtime.root.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    geometries.add(object.geometry);
    for(const material of (Array.isArray(object.material)?object.material:[object.material])){
     materials.add(material);
     for(const value of Object.values(material)){
      if(value instanceof THREE.Texture)textures.add(value);
     }
    }
   });
  }
  for(const texture of textures)texture.dispose();
  for(const material of materials)material.dispose();
  for(const geometry of geometries)geometry.dispose();
  for(const id of ids)this.placedFurniture.delete(id);
 }

 private async detachSelectedFurnitureFromSlot():Promise<void>{
  const current=this.world.placedFurniture?.find(item=>item.id===this.selectedPlacedFurnitureId);
  const runtime=current?this.placedFurniture.get(current.id):undefined;
  if(!current?.parentFurnitureId||!runtime)return;
  this.scene.updateMatrixWorld(true);
  runtime.root.updateWorldMatrix(true,false);
  this.scene.attach(runtime.root);
  const position=runtime.root.position.clone();
  const quaternion=runtime.root.quaternion.clone();
  const scale=clampFurnitureScale(runtime.root.scale.x);
  const updated=(this.world.placedFurniture??[]).map(item=>{
   if(item.id!==current.id)return item;
   const next:FurniturePlacement={
    ...item,x:position.x,y:position.y,z:position.z,
    rotation:0,scale,anchor:'floor',
    worldRotationQuaternion:quaternion.toArray().slice(0,4)
   };
   delete next.parentFurnitureId;
   delete next.parentSlotResourceKey;
   delete next.parentSlotIndex;
   delete next.slotRotationRows;
   return next;
  });
  await this.saveFurniturePlacements(updated);
  this.refreshTargets();this.drawActions();
  this.say(current.name+' foi retirado do slot e agora é um objeto independente.');
 }

 private async removeSelectedFurniture():Promise<void>{
  const id=this.selectedPlacedFurnitureId;if(!id)return;
  const ids=this.collectFurnitureRemovalIds([id]);
  this.disposePlacedFurniture(ids);
  this.selectedPlacedFurnitureId=null;this.selected=null;this.refreshTargets();
  await this.saveFurniturePlacements((this.world.placedFurniture??[]).filter(item=>!ids.has(item.id)));
  this.drawActions();
  this.say(ids.size>1
   ?'Móvel e '+(ids.size-1)+' objeto(s) encaixado(s) removidos do cômodo.'
   :'Móvel removido do cômodo. O modelo continua salvo na Biblioteca de CC.');
 }

 private toggleBuildMode():void{
  if(this.buildMode){
   this.buildMode=false;
   const previousPause=this.world.buildModePreviousPaused;
   const restored:WorldState={
    ...this.world,
    paused:typeof previousPause==='boolean'?previousPause:this.buildModeWasPaused,
    updatedAt:Date.now()
   };
   delete restored.buildModePreviousPaused;
   this.world=restored;
  }else{
   this.buildModeWasPaused=this.world.paused;
   this.buildMode=true;
   this.clearMovement();
   this.pendingActivityId=null;
   this.world={
    ...this.world,
    paused:true,
    buildModePreviousPaused:this.buildModeWasPaused,
    updatedAt:Date.now()
   };
  }
  document.body.classList.toggle('is-build-mode',this.buildMode);
  const button=this.el<HTMLButtonElement>('build-mode-toggle');
  button.setAttribute('aria-pressed',String(this.buildMode));
  button.textContent=this.buildMode?'Sair da construção':'Construir';
  this.syncTimeControls();
  this.drawActions();
  this.drawRoomFurniture();
  this.updateFurnitureDeleteButtons();
  void this.saveWorld();
 }

 private updateFurnitureDeleteButtons():void{
  const host=this.el<HTMLDivElement>('furniture-delete-overlay');
  const activeIds=new Set((this.world.placedFurniture??[]).map(item=>item.id));
  for(const [id,button] of this.furnitureDeleteButtons){
   if(!activeIds.has(id)){button.remove();this.furnitureDeleteButtons.delete(id);}
  }
  if(!this.buildMode){
   if(this.furnitureDeleteButtons.size||host.childElementCount){
    host.replaceChildren();this.furnitureDeleteButtons.clear();
   }
   return;
  }
  for(const placement of this.world.placedFurniture??[]){
   const runtime=this.placedFurniture.get(placement.id);if(!runtime)continue;
   let button=this.furnitureDeleteButtons.get(placement.id);
   if(!button){
    button=document.createElement('button');button.type='button';button.className='world-furniture-delete';button.textContent='×';
    button.title='Excluir móvel';button.setAttribute('aria-label','Excluir '+placement.name);
    button.addEventListener('click',event=>{event.stopPropagation();this.selectedPlacedFurnitureId=placement.id;void this.removeSelectedFurniture();});
    this.furnitureDeleteButtons.set(placement.id,button);host.append(button);
   }
   const position=runtime.root.getWorldPosition(new THREE.Vector3());position.y+=.85;position.project(this.camera);
   const rect=this.canvas.getBoundingClientRect();
   const x=(position.x*.5+.5)*rect.width,y=(-position.y*.5+.5)*rect.height;
   const visible=position.z>-1&&position.z<1&&x>=0&&x<=rect.width&&y>=0&&y<=rect.height;
   button.hidden=!visible;
   if(visible){button.style.left=x+'px';button.style.top=y+'px';}
  }
 }

 private resize():void{
  const width=this.canvas.clientWidth||1,height=this.canvas.clientHeight||1;
  this.camera.aspect=width/height;this.camera.updateProjectionMatrix();this.renderer.setSize(width,height,false);
 }

 private animate=():void=>{
  if(this.disposed)return;
  this.frame=requestAnimationFrame(this.animate);
  const delta=Math.min(this.clock.getDelta(),.05);
  this.controls.update();this.moveCharacter(delta);this.updateFurnitureDeleteButtons();
  this.targetFollow.set(this.actor.position.x,this.actor.position.y+.95,this.actor.position.z);
  this.controls.target.lerp(this.targetFollow,Math.min(1,delta*2.4));
  for(const item of this.furniture.values())item.update(delta);
  this.avatar?.vrm.update(delta);
  this.renderer.render(this.scene,this.camera);
 };

 private planMovementTo(target:{x:number;z:number}):boolean{
  const colliders=this.getCurrentColliders();
  const route=findPathAroundColliders(
   {x:this.actor.position.x,z:this.actor.position.z},
   target,
   undefined,
   colliders,
   ROOM_WALK_BOUNDS
  );
  if(!route){this.clearMovement();return false;}
  this.movementColliders=colliders;
  this.movementPath=route.map(point=>new THREE.Vector3(point.x,0,point.z));
  this.destination=this.movementPath.length?this.movementPath[this.movementPath.length-1].clone():null;
  if(this.movementPath.length===0)this.finishMovement();
  return true;
 }

 private clearMovement():void{
  this.destination=null;
  this.movementPath=[];
  this.movementColliders=[];
 }

 private moveCharacter(delta:number):void{
  if(!this.destination||this.movementPath.length===0||this.world.paused||this.buildMode)return;
  const waypoint=this.movementPath[0];
  const offset=waypoint.clone().sub(this.actor.position);offset.y=0;
  const distance=offset.length();
  if(distance<.10){
   this.movementPath.shift();
   if(this.movementPath.length===0)this.finishMovement();
   return;
  }
  const direction=offset.normalize();
  const step=Math.min(distance,delta*2.2);
  if(step<=0)return;
  const previousX=this.actor.position.x,previousZ=this.actor.position.z;
  const moved=moveWithFurnitureCollisions(
   this.actor.position,
   {x:direction.x*step,z:direction.z*step},
   undefined,
   this.movementColliders
  );
  const travelled=Math.hypot(moved.x-previousX,moved.z-previousZ);
  if(travelled<0.0001){
   this.clearMovement();
   this.pendingActivityId=null;
   this.drawActions();
   this.say('O caminho foi bloqueado por um móvel. Escolha outro destino ou reorganize o cômodo.',true);
   return;
  }
  this.actor.position.x=THREE.MathUtils.clamp(moved.x,ROOM_WALK_BOUNDS.minX,ROOM_WALK_BOUNDS.maxX);
  this.actor.position.z=THREE.MathUtils.clamp(moved.z,ROOM_WALK_BOUNDS.minZ,ROOM_WALK_BOUNDS.maxZ);
  this.actor.rotation.y=Math.atan2(direction.x,direction.z);
  if(Math.hypot(waypoint.x-this.actor.position.x,waypoint.z-this.actor.position.z)<.10){
   this.movementPath.shift();
   if(this.movementPath.length===0)this.finishMovement();
  }
 }

 private finishMovement():void{
  this.clearMovement();
  const queued=this.pendingActivityId;
  this.pendingActivityId=null;
  if(queued)void this.beginActivity(queued);
 }

 private async tick():Promise<void>{
  if(this.disposed||this.world.paused||this.ticking)return;
  this.ticking=true;
  try{
   const elapsed=this.world.speed;
   this.character=tickCharacter(this.character,elapsed);
   const progress=advanceActivity(this.world,elapsed);
   this.world=tickWorld(progress.world,elapsed);
   if(progress.completed){
    const result=applyActivityEffects(this.character,progress.completed.id);
    this.character=result.character;this.say(result.activity.feedback);this.drawSkills();this.drawActions();
    if(progress.completed.id==='study'||progress.completed.id==='draw')this.playFurnitureAnimation('desk','close');
   }
   this.drawNeeds();this.drawTime();if(this.world.currentActivity)this.drawActions();
   if(!this.persistenceReady)return;
   const writes:Promise<unknown>[]=[database.world.put(this.world)];
   if(this.character.id!=='demo-character')writes.push(database.characters.put(this.character));
   await Promise.all(writes);this.el('save-status-text').textContent='Salvamento local ativado';
  }catch{this.el('save-status-text').textContent='Não foi possível salvar neste momento';}
  finally{this.ticking=false;}
 }

 private async saveCharacter():Promise<void>{
  if(!this.persistenceReady){this.say('O armazenamento local não está disponível.',true);return;}
  const name=this.el<HTMLInputElement>('character-name').value.trim()||'Personagem';
  const source=this.el<HTMLInputElement>('vroid-input').files?.[0];
  const vrm=this.el<HTMLInputElement>('vrm-input').files?.[0];
  const selectedId=this.el<HTMLSelectElement>('character-select').value;
  if(!source&&!vrm&&!selectedId){this.say('Selecione um arquivo .vroid ou .vrm.',true);return;}
  for(const file of [source,vrm])if(file&&file.size>MAX_FILE_BYTES){this.say(file.name+' excede o limite de 100 MB.',true);return;}
  if(source&&!source.name.toLowerCase().endsWith('.vroid')){this.say('O arquivo-fonte deve terminar em .vroid.',true);return;}
  if(vrm&&!vrm.name.toLowerCase().endsWith('.vrm')){this.say('O avatar deve terminar em .vrm.',true);return;}
  const existing=selectedId?await database.characters.get(selectedId):undefined;
  const record=existing?{...existing,name,updatedAt:Date.now()}:createDefaultCharacter(name,crypto.randomUUID());
  if(source){record.sourceVroid=source.slice(0,source.size,source.type||'application/octet-stream');record.sourceVroidName=source.name;}
  if(vrm){record.vrmFile=vrm.slice(0,vrm.size,'model/vrm');record.vrmFileName=vrm.name;}
  try{
   await database.characters.put(record);
   this.fillCharacterSelect(await database.characters.orderBy('createdAt').toArray());
   await this.setCharacter(record);
   this.el<HTMLInputElement>('vroid-input').value='';this.el<HTMLInputElement>('vrm-input').value='';
   this.say(source&&!vrm?'.vroid preservado. Exporte o .vrm no VRoid Studio para exibir o avatar.':'Personagem salvo localmente.');
  }catch(error){this.say('Falha ao salvar: '+this.errorText(error),true);}
 }

 private async selectCharacter(id:string):Promise<void>{
  const record=await database.characters.get(id);if(record)await this.setCharacter(record);
 }

 private async setCharacter(record:CharacterRecord):Promise<void>{
  const selectionToken=++this.characterSelectionToken;
  this.character=record;this.world={...this.world,activeCharacterId:record.id};
  this.el<HTMLInputElement>('character-name').value=record.name;
  this.el('active-character-name').textContent=record.name;
  this.el<HTMLSelectElement>('character-select').value=record.id;
  await this.replaceAvatar(record.vrmFile,record.vrmFileName);
  if(this.disposed||selectionToken!==this.characterSelectionToken)return;
  this.el('character-file-status').textContent=record.vrmFileName
   ?record.vrmFileName+(record.sourceVroidName?' · .vroid associado':'')
   :record.sourceVroidName?'.vroid preservado · falta importar .vrm':'Avatar demonstrativo · importe um VRM';
  this.drawNeeds();this.drawSkills();this.drawActions();await this.saveWorld();
 }

 private disposeActorContents():void{
  const hadAvatar=Boolean(this.avatar);
  if(this.avatar){this.avatar.dispose();this.avatar=null;}
  if(!hadAvatar){
   for(const child of [...this.actor.children]){
    child.traverse(object=>{
     if(!(object instanceof THREE.Mesh))return;
     object.geometry.dispose();
     for(const material of (Array.isArray(object.material)?object.material:[object.material])){
      for(const value of Object.values(material))if(value instanceof THREE.Texture)value.dispose();
      material.dispose();
     }
    });
   }
  }
  this.actor.clear();
 }

 private async replaceAvatar(blob?:Blob,filename?:string):Promise<void>{
  const requestToken=++this.avatarLoadToken;
  this.disposeActorContents();
  if(!blob){
   if(!this.disposed&&requestToken===this.avatarLoadToken)this.actor.add(createPlaceholderCharacter());
   return;
  }
  try{
   const {loadVrmAvatar}=await import('./vrm-loader');
   const loaded=await loadVrmAvatar(new File([blob],filename||'avatar.vrm',{type:'model/vrm'}));
   if(this.disposed||requestToken!==this.avatarLoadToken){
    loaded.dispose();
    return;
   }
   this.avatar=loaded;
   this.actor.add(loaded.root);
   this.say('Avatar VRM carregado no ambiente 3D.');
  }catch(error){
   if(this.disposed||requestToken!==this.avatarLoadToken)return;
   this.actor.add(createPlaceholderCharacter());
   this.say('Falha ao carregar VRM: '+this.errorText(error),true);
  }
 }

 private fillCharacterSelect(records:CharacterRecord[]):void{
  const select=this.el<HTMLSelectElement>('character-select'),active=select.value;
  select.replaceChildren(new Option('Personagem demonstrativo',''));
  for(const record of records)select.add(new Option(record.name,record.id));
  select.value=records.some(record=>record.id===active)?active:'';
 }

 private drawActions():void{
  this.drawObjectMenu();
  const title=this.el('interaction-title'),description=this.el('interaction-description'),root=this.el('interaction-actions');
  root.replaceChildren();
  const current=this.world.currentActivity;
  if(current){
   const activity=ACTIVITIES[current.id];
   const percent=activity?100*(1-current.remainingMinutes/current.totalMinutes):0;
   title.textContent=activity?activity.label:'Atividade em andamento';
   description.textContent='Tempo restante: '+Math.ceil(current.remainingMinutes)+' minutos de jogo.';
   const track=document.createElement('div');track.className='activity-progress';
   const fill=document.createElement('span');fill.style.width=Math.max(0,Math.min(100,percent))+'%';track.append(fill);root.append(track);
   const cancel=document.createElement('button');cancel.type='button';cancel.className='action-button cancel-button';
   cancel.textContent='Cancelar atividade';cancel.addEventListener('click',()=>void this.cancelActivity());root.append(cancel);return;
  }
  if(this.pendingActivityId){
   const pending=ACTIVITIES[this.pendingActivityId];
   title.textContent=pending?'Aproximando: '+pending.label:'Aproximando do móvel';
   description.textContent='A atividade começará quando a personagem chegar ao ponto de interação.';
   return;
  }
  if(!this.selected){title.textContent='Escolha um objeto';description.textContent='Selecione um objeto interativo no cômodo para ver as atividades disponíveis.';return;}
  title.textContent=this.selected.title;description.textContent=this.selected.description;
  for(const id of this.selected.actions){
   const activity=ACTIVITIES[id];if(!activity)continue;
   const button=document.createElement('button');button.type='button';button.className='action-button';
   button.textContent=activity.label+' · '+activity.duration+' min';
   button.disabled=this.world.paused;
   button.addEventListener('click',()=>void this.beginActivity(id));root.append(button);
  }
 }

 private drawObjectMenu():void{
  const menu=this.el<HTMLDivElement>('object-menu');
  const title=this.el('object-menu-title');
  const description=this.el('object-menu-description');
  const actions=this.el('object-menu-actions');
  actions.replaceChildren();
  if(!this.selected){menu.hidden=true;return;}
  menu.hidden=false;
  title.textContent=this.selected.title;
  description.textContent=this.selected.description;
  if(this.world.currentActivity){
   description.textContent+=' A personagem está ocupada; termine ou cancele a atividade atual antes de começar outra.';
   return;
  }
  if(this.pendingActivityId){
   description.textContent+=' A personagem está se aproximando; a ação começará quando ela chegar.';
   return;
  }
  for(const id of this.selected.actions){
   const activity=ACTIVITIES[id];if(!activity)continue;
   const button=document.createElement('button');
   button.type='button';
   button.className='object-action-button';
   button.textContent=activity.label+' · '+activity.duration+' min';
   button.disabled=this.world.paused;
   button.addEventListener('click',()=>void this.beginActivity(id));
   actions.append(button);
  }
 }

 private playFurnitureAnimation(furnitureId:string,clipName:string):void{
  const runtime=this.furniture.get(furnitureId);
  if(runtime?.clipNames.includes(clipName))runtime.play(clipName);
 }

 private async beginActivity(id:string):Promise<void>{
  if(this.world.paused){this.say('Retome a simulação antes de iniciar uma atividade.',true);return;}
  if(this.selected){
   const [x,z]=this.selected.approach;
   const approach=findNearestWalkablePoint(
    {x,z},undefined,1.2,this.getCurrentColliders(),ROOM_WALK_BOUNDS
   );
   if(!approach){
    this.pendingActivityId=null;this.drawActions();
    this.say('Não há um ponto livre para usar este móvel. Libere espaço ao redor dele.',true);
    return;
   }
   const distance=Math.hypot(this.actor.position.x-approach.x,this.actor.position.z-approach.z);
   if(distance>.32){
    this.pendingActivityId=id;
    if(!this.planMovementTo(approach)){
     this.pendingActivityId=null;this.drawActions();
     this.say('Não encontrei um caminho até o ponto de interação deste móvel.',true);
     return;
    }
    this.drawActions();
    this.say('A personagem está se aproximando de '+this.selected.title.toLowerCase()+'.');
    return;
   }
  }
  this.clearMovement();
  this.pendingActivityId=null;
  try{
   this.world=startActivity(this.world,id);
   if((id==='study'||id==='draw')&&this.selected?.id==='desk')this.playFurnitureAnimation('desk','open');
   this.drawActions();await this.saveWorld();
   this.say(ACTIVITIES[id].label+' começou.');
  }catch(error){this.say(this.errorText(error),true);}
 }
 private async cancelActivity():Promise<void>{
  if(!this.world.currentActivity)return;
  const updated:WorldState={...this.world};delete updated.currentActivity;this.world={...updated,updatedAt:Date.now()};
  if(this.selected?.id==='desk')this.playFurnitureAnimation('desk','close');
  this.drawActions();await this.saveWorld();this.say('Atividade cancelada. Nenhuma recompensa foi aplicada.');
 }

 private drawNeeds():void{
  const root=this.el('needs-list');root.replaceChildren();
  for(const [key,meta] of Object.entries(NEED_META) as [keyof NeedState,(typeof NEED_META)[keyof NeedState]][]){
   const value=Math.round(this.character.needs[key]),row=document.createElement('div');row.className='meter-row';
   row.innerHTML='<div class="meter-label"><span>'+meta.label+'</span><strong>'+value+'%</strong></div><div class="meter-track"><span style="width:'+value+'%;--meter-color:'+meta.color+'"></span></div>';
   root.append(row);
  }
 }
 private drawSkills():void{
  const root=this.el('skills-list');root.replaceChildren();
  for(const [key,label] of Object.entries(SKILL_META) as [SkillId,string][]){
   const skill=this.character.skills[key],row=document.createElement('div');row.className='skill-row';
   row.innerHTML='<div class="skill-label"><span>'+label+'</span><strong>Nv. '+skill.level+'</strong></div><div class="skill-track"><span style="width:'+Math.min(100,skill.xp)+'%"></span></div>';
   root.append(row);
  }
 }
 private drawTime():void{
  this.el('day-label').textContent='Dia '+this.world.day;
  this.el('clock-label').textContent=formatGameTime(this.world.minuteOfDay);
 }
 private syncTimeControls():void{
  const pause=this.el<HTMLButtonElement>('pause-button');
  pause.textContent=this.world.paused?'Retomar':'Pausar';
  pause.disabled=this.buildMode;
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach(button=>{
   button.classList.toggle('is-active',Number(button.dataset.speed)===this.world.speed);
   button.disabled=this.buildMode;
  });
 }
 private async saveWorld():Promise<void>{
  if(!this.persistenceReady)return;
  try{await database.world.put(this.world);}catch{this.el('save-status-text').textContent='Falha ao salvar o relógio';}
 }
 private say(message:string,error=false):void{
  const box=this.el('feedback');box.textContent=message;box.classList.toggle('is-error',error);
 }
 private errorText(error:unknown):string{return error instanceof Error?error.message:String(error);}
 destroy():void{
  this.disposed=true;this.avatarLoadToken+=1;this.characterSelectionToken+=1;
  window.clearInterval(this.timer);window.cancelAnimationFrame(this.frame);
  window.removeEventListener('resize',this.onResize);this.canvas.removeEventListener('pointerdown',this.onPointerDown);
  this.canvas.removeEventListener('pointerup',this.onPointerUp);
  window.removeEventListener('ppl:place-cc-asset',this.onPlaceCcAsset);
  window.removeEventListener('ppl:delete-cc-asset',this.onDeleteCcAsset);
  this.disposeActorContents();
  this.controls.dispose();this.renderer.dispose();void database.close();
 }
}
