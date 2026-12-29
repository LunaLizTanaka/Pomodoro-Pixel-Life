import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {database} from './database';
import {ACTIVITIES,NEED_META,SKILL_META,advanceActivity,applyActivityEffects,createDefaultCharacter,createDefaultWorld,formatGameTime,startActivity,tickCharacter,tickWorld} from './simulation';
import {createPlaceholderCharacter,createRoom,loadFurnitureAssets,INTERACTABLES,type FurnitureRuntime,type InteractableObject} from './world';
import {loadVrmAvatar,type LoadedAvatar} from './vrm-loader';
import type {CharacterRecord,NeedState,SkillId,WorldState} from './types';
import {findNearestWalkablePoint,isPositionBlocked,moveWithFurnitureCollisions} from './collision';

const MAX_FILE_BYTES=100*1024*1024;

export class GameApp{
 private canvas:HTMLCanvasElement;
 private scene=new THREE.Scene();
 private camera=new THREE.PerspectiveCamera(42,1,.1,100);
 private renderer:THREE.WebGLRenderer;
 private controls:OrbitControls;
 private raycaster=new THREE.Raycaster();
 private pointer=new THREE.Vector2();
 private floor:THREE.Mesh;
 private actor=new THREE.Group();
 private targets:THREE.Object3D[]=[];
 private furniture=new Map<string,FurnitureRuntime>();
 private character=createDefaultCharacter();
 private world:WorldState=createDefaultWorld();
 private avatar:LoadedAvatar|null=null;
 private selected:InteractableObject|null=null;
 private destination:THREE.Vector3|null=null;
 private pendingActivityId:string|null=null;
 private frame=0;
 private timer=0;
 private clock=new THREE.Clock();
 private persistenceReady=false;
 private disposed=false;
 private ticking=false;
 private dragStart:{x:number;y:number}|null=null;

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
  try{
   const loadedFurniture=await loadFurnitureAssets(this.scene);
   this.furniture=new Map(loadedFurniture.map(item=>[item.id,item]));
   this.targets=[];this.scene.traverse(object=>{if(object.userData.interaction)this.targets.push(object);});
   await database.open();this.persistenceReady=true;
   this.world=(await database.world.get('main'))??createDefaultWorld();
   await database.world.put(this.world);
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

 private el<T extends HTMLElement>(id:string):T{
  const node=document.getElementById(id);
  if(!node)throw new Error('Elemento ausente: #'+id);
  return node as T;
 }

 private bindEvents():void{
  window.addEventListener('resize',this.onResize);
  this.canvas.addEventListener('pointerdown',this.onPointerDown);
  this.canvas.addEventListener('pointerup',this.onPointerUp);
  this.el('save-character-button').addEventListener('click',()=>void this.saveCharacter());
  this.el('close-object-menu').addEventListener('click',()=>{this.selected=null;this.drawActions();});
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
 private onPointerDown=(event:PointerEvent):void=>{this.dragStart={x:event.clientX,y:event.clientY};};
 private onPointerUp=(event:PointerEvent):void=>{
  const start=this.dragStart;this.dragStart=null;
  if(!start||event.button!==0||Math.hypot(event.clientX-start.x,event.clientY-start.y)>5)return;
  const rect=this.canvas.getBoundingClientRect();
  this.pointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
  this.raycaster.setFromCamera(this.pointer,this.camera);
  const hit=this.raycaster.intersectObjects(this.targets,true).find(item=>this.getInteraction(item.object));
  if(hit){
   const id=this.getInteraction(hit.object);if(!id)return;
   this.selected=INTERACTABLES[id];
   this.pendingActivityId=null;
   const approach=findNearestWalkablePoint({x:this.selected.approach[0],z:this.selected.approach[1]});
   if(!isPositionBlocked(approach)){
    this.destination=new THREE.Vector3(THREE.MathUtils.clamp(approach.x,-3.25,3.25),0,THREE.MathUtils.clamp(approach.z,-2.72,2.72));
   }else{
    this.destination=null;
    this.say('Não encontrei um espaço livre ao lado deste móvel.',true);
   }
   this.drawActions();this.say(this.selected.title+' selecionado. Escolha uma ação no menu.');return;
  }
  const ground=this.raycaster.intersectObject(this.floor,false)[0];
  if(ground){
   this.pendingActivityId=null;
   const desired={x:THREE.MathUtils.clamp(ground.point.x,-3.25,3.25),z:THREE.MathUtils.clamp(ground.point.z,-2.72,2.72)};
   const walkable=findNearestWalkablePoint(desired);
   this.destination=new THREE.Vector3(walkable.x,0,walkable.z);
   this.selected=null;this.drawActions();
  }
 };

 private getInteraction(object:THREE.Object3D):InteractableObject['id']|null{
  for(let node:THREE.Object3D|null=object;node;node=node.parent){
   const id=node.userData.interaction as InteractableObject['id']|undefined;
   if(id&&id in INTERACTABLES)return id;
  }
  return null;
 }

 private resize():void{
  const width=this.canvas.clientWidth||1,height=this.canvas.clientHeight||1;
  this.camera.aspect=width/height;this.camera.updateProjectionMatrix();this.renderer.setSize(width,height,false);
 }

 private animate=():void=>{
  if(this.disposed)return;
  this.frame=requestAnimationFrame(this.animate);
  const delta=Math.min(this.clock.getDelta(),.05);
  this.controls.update();this.moveCharacter(delta);
  this.controls.target.lerp(new THREE.Vector3(this.actor.position.x,this.actor.position.y+.95,this.actor.position.z),Math.min(1,delta*2.4));
  for(const item of this.furniture.values())item.update(delta);
  this.avatar?.vrm.update(delta);
  this.renderer.render(this.scene,this.camera);
 };

 private moveCharacter(delta:number):void{
  if(!this.destination)return;
  const offset=this.destination.clone().sub(this.actor.position);offset.y=0;
  const distance=offset.length();
  if(distance<.12){this.finishMovement();return;}
  const direction=offset.normalize();
  const step=Math.min(distance,delta*2.2);
  const moved=moveWithFurnitureCollisions(this.actor.position,{x:direction.x*step,z:direction.z*step});
  this.actor.position.x=THREE.MathUtils.clamp(moved.x,-3.25,3.25);
  this.actor.position.z=THREE.MathUtils.clamp(moved.z,-2.72,2.72);
  this.actor.rotation.y=Math.atan2(direction.x,direction.z);
  if(this.destination&&Math.hypot(this.destination.x-this.actor.position.x,this.destination.z-this.actor.position.z)<.12){
   this.finishMovement();
  }
 }

 private finishMovement():void{
  this.destination=null;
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
  this.character=record;this.world={...this.world,activeCharacterId:record.id};
  this.el<HTMLInputElement>('character-name').value=record.name;
  this.el('active-character-name').textContent=record.name;
  this.el<HTMLSelectElement>('character-select').value=record.id;
  await this.replaceAvatar(record.vrmFile,record.vrmFileName);
  this.el('character-file-status').textContent=record.vrmFileName
   ?record.vrmFileName+(record.sourceVroidName?' · .vroid associado':'')
   :record.sourceVroidName?'.vroid preservado · falta importar .vrm':'Avatar demonstrativo · importe um VRM';
  this.drawNeeds();this.drawSkills();this.drawActions();await this.saveWorld();
 }

 private async replaceAvatar(blob?:Blob,filename?:string):Promise<void>{
  this.avatar?.dispose();this.avatar=null;this.actor.clear();
  if(!blob){this.actor.add(createPlaceholderCharacter());return;}
  try{
   const loaded=await loadVrmAvatar(new File([blob],filename||'avatar.vrm',{type:'model/vrm'}));
   this.avatar=loaded;this.actor.add(loaded.root);this.say('Avatar VRM carregado no ambiente 3D.');
  }catch(error){this.actor.add(createPlaceholderCharacter());this.say('Falha ao carregar VRM: '+this.errorText(error),true);}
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
  if(!this.selected){title.textContent='Escolha um objeto';description.textContent='Clique na cama, escrivaninha, cozinha, sofá ou celular para descobrir o que fazer.';return;}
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
   const distance=Math.hypot(this.actor.position.x-x,this.actor.position.z-z);
   if(distance>.32){
    this.pendingActivityId=id;
    this.destination=new THREE.Vector3(x,0,z);
    this.drawActions();
    this.say('A personagem está se aproximando de '+this.selected.title.toLowerCase()+'.');
    return;
   }
  }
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
  this.el<HTMLButtonElement>('pause-button').textContent=this.world.paused?'Retomar':'Pausar';
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach(button=>button.classList.toggle('is-active',Number(button.dataset.speed)===this.world.speed));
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
  this.disposed=true;window.clearInterval(this.timer);window.cancelAnimationFrame(this.frame);
  window.removeEventListener('resize',this.onResize);this.canvas.removeEventListener('pointerdown',this.onPointerDown);
  this.canvas.removeEventListener('pointerup',this.onPointerUp);this.avatar?.dispose();
  this.controls.dispose();this.renderer.dispose();void database.close();
 }
}
