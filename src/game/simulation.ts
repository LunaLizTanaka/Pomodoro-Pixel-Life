import type { ActivityDefinition, ActivityProgress, CharacterRecord, NeedState, SkillId, SkillsState, WorldState } from './types';

export const NEED_META: Record<keyof NeedState, {label: string; color: string}> = {
  hunger:{label:'Fome',color:'#d99b72'}, energy:{label:'Energia',color:'#9a8bc4'},
  hygiene:{label:'Higiene',color:'#80aeb3'}, fun:{label:'Diversão',color:'#d78da7'},
  social:{label:'Social',color:'#8da98b'}, comfort:{label:'Conforto',color:'#c3a16f'}
};
export const SKILL_META: Record<SkillId,string> = {
  cooking:'Culinária', creativity:'Criatividade', logic:'Lógica', gardening:'Jardinagem',
  charisma:'Carisma', music:'Música', programming:'Programação'
};
export const ACTIVITIES: Record<string,ActivityDefinition> = {
  sleep:{id:'sleep',label:'Descansar',duration:120,effects:{energy:34,hunger:-3,hygiene:-2,comfort:12},feedback:'Você descansou. Sua energia foi recuperada.'},
  study:{id:'study',label:'Estudar programação',duration:60,effects:{energy:-7,fun:-3,comfort:-2},skillRewards:{programming:28,logic:10},feedback:'Estudo concluído. Programação e lógica receberam experiência.'},
  draw:{id:'draw',label:'Desenhar',duration:45,effects:{energy:-4,fun:12,comfort:2},skillRewards:{creativity:30},feedback:'Desenho concluído. Criatividade recebeu experiência.'},
  snack:{id:'snack',label:'Fazer um lanche',duration:30,effects:{hunger:32,energy:4,hygiene:-1},skillRewards:{cooking:8},feedback:'Lanche preparado. Fome reduzida e culinária praticada.'},
  relax:{id:'relax',label:'Relaxar no sofá',duration:40,effects:{energy:8,fun:18,comfort:14},feedback:'Você descansou. Diversão e conforto aumentaram.'},
  chat:{id:'chat',label:'Conversar por mensagem',duration:25,effects:{social:20,fun:5,energy:-2},skillRewards:{charisma:8},feedback:'A conversa ajudou a melhorar a socialização.'},
  shower:{id:'shower',label:'Tomar banho',duration:25,effects:{hygiene:42,comfort:4,energy:-2},feedback:'Banho concluído. Higiene e conforto melhoraram.'},
  garden:{id:'garden',label:'Cuidar da planta',duration:35,effects:{fun:8,comfort:6,energy:-2},skillRewards:{gardening:18},feedback:'Você cuidou da planta e praticou jardinagem.'},
  music:{id:'music',label:'Ouvir música',duration:35,effects:{fun:17,social:2},skillRewards:{music:15},feedback:'Sessão de música concluída. Diversão e habilidade musical aumentaram.'}
};
const DRAIN: NeedState = {hunger:-0.012,energy:-0.008,hygiene:-0.004,fun:-0.006,social:-0.003,comfort:-0.002};
export function createDefaultNeeds(): NeedState { return {hunger:82,energy:86,hygiene:90,fun:72,social:68,comfort:88}; }
export function createDefaultSkills(): SkillsState {
  return {cooking:{level:1,xp:0},creativity:{level:1,xp:0},logic:{level:1,xp:0},gardening:{level:1,xp:0},charisma:{level:1,xp:0},music:{level:1,xp:0},programming:{level:1,xp:0}};
}
export function createDefaultCharacter(name='Personagem',id='demo-character'): CharacterRecord {
  const now=Date.now();
  return {id,name:name.trim()||'Personagem',createdAt:now,updatedAt:now,needs:createDefaultNeeds(),skills:createDefaultSkills()};
}
export function createDefaultWorld(): WorldState { return {id:'main',day:1,minuteOfDay:480,speed:1,paused:false,pauseStateVersion:1,updatedAt:Date.now()}; }
/**
 * Restores a saved world after the page has been reopened.
 *
 * Build Mode used to persist `paused: true` without persisting why it was
 * paused. Older saves therefore looked unpaused in the UI but blocked avatar
 * movement forever. New saves carry the pause state that existed before Build
 * Mode; old ambiguous pause flags are resumed once so the user is not trapped.
 */
export function restoreWorldAfterReload(world: WorldState): WorldState {
  const { buildModePreviousPaused, ...savedWorld } = world;
  const restoredPause = typeof buildModePreviousPaused === 'boolean'
    ? buildModePreviousPaused
    : world.pauseStateVersion === 1
      ? world.paused
      : false;
  return {
    ...savedWorld,
    paused: restoredPause,
    pauseStateVersion: 1
  };
}
function clamp(value:number):number { return Math.max(0,Math.min(100,value)); }
export function tickCharacter(character:CharacterRecord,minutes:number):CharacterRecord {
  if(!Number.isFinite(minutes)||minutes<=0)return character;
  const needs={...character.needs};
  for(const key of Object.keys(DRAIN) as (keyof NeedState)[])needs[key]=clamp(needs[key]+DRAIN[key]*minutes);
  return {...character,needs,updatedAt:Date.now()};
}
export function tickWorld(world:WorldState,minutes:number):WorldState {
  if(!Number.isFinite(minutes)||minutes<=0)return world;
  const total=world.minuteOfDay+minutes,days=Math.floor(total/1440);
  return {...world,day:world.day+days,minuteOfDay:total%1440,updatedAt:Date.now()};
}
export function startActivity(world:WorldState,id:string):WorldState {
  const activity=ACTIVITIES[id];
  if(!activity)throw new Error('Atividade desconhecida: '+id);
  if(world.currentActivity)throw new Error('Já existe uma atividade em andamento.');
  const progress:ActivityProgress={id,remainingMinutes:activity.duration,totalMinutes:activity.duration};
  return {...world,currentActivity:progress,updatedAt:Date.now()};
}
export function advanceActivity(world:WorldState,minutes:number):{world:WorldState;completed?:ActivityDefinition} {
  const current=world.currentActivity;
  if(!current||!Number.isFinite(minutes)||minutes<=0)return {world};
  const remaining=Math.max(0,current.remainingMinutes-minutes);
  if(remaining>0)return {world:{...world,currentActivity:{...current,remainingMinutes:remaining},updatedAt:Date.now()}};
  const finished:WorldState={...world};delete finished.currentActivity;finished.updatedAt=Date.now();
  return {world:finished,completed:ACTIVITIES[current.id]};
}
export function applyActivityEffects(character:CharacterRecord,id:string):{character:CharacterRecord;activity:ActivityDefinition} {
  const activity=ACTIVITIES[id];if(!activity)throw new Error('Atividade desconhecida: '+id);
  const needs={...character.needs};
  for(const [key,value] of Object.entries(activity.effects) as [keyof NeedState,number][])needs[key]=clamp(needs[key]+value);
  const skills=structuredClone(character.skills);
  for(const [key,value] of Object.entries(activity.skillRewards??{}) as [SkillId,number][]) {
    const skill=skills[key];if(!skill)continue;
    let xp=skill.xp+value,level=skill.level;
    while(xp>=100&&level<10){xp-=100;level++;}
    if(level>=10)xp=Math.min(xp,99);
    skill.level=level;skill.xp=xp;
  }
  return {character:{...character,needs,skills,updatedAt:Date.now()},activity};
}
export function applyActivity(character:CharacterRecord,id:string):{character:CharacterRecord;activity:ActivityDefinition} {
  const activity=ACTIVITIES[id];if(!activity)throw new Error('Atividade desconhecida: '+id);
  return applyActivityEffects(tickCharacter(character,activity.duration),id);
}
export function formatGameTime(minute:number):string {
  const value=Math.floor(minute)%1440;
  return Math.floor(value/60).toString().padStart(2,'0')+':'+(value%60).toString().padStart(2,'0');
}