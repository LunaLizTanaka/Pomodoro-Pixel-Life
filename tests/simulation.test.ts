import {describe,expect,it} from 'vitest';
import {ACTIVITIES,advanceActivity,applyActivity,applyActivityEffects,createDefaultCharacter,createDefaultWorld,formatGameTime,restoreWorldAfterReload,startActivity,tickCharacter,tickWorld} from '../src/game/simulation';
describe('life simulation core',()=>{
 it('awards XP to the right skills and applies needs',()=>{const before=createDefaultCharacter('Test','test-1');const result=applyActivity(before,'study');expect(result.character.skills.programming.xp).toBe(28);expect(result.character.skills.logic.xp).toBe(10);expect(result.character.needs.energy).toBeLessThan(before.needs.energy);expect(result.activity.duration).toBe(60);});
 it('levels skills at 100 XP',()=>{const c=createDefaultCharacter('Test','test-2');c.skills.creativity.xp=85;const result=applyActivity(c,'draw');expect(result.character.skills.creativity.level).toBe(2);expect(result.character.skills.creativity.xp).toBe(15);});
 it('clamps needs to 0–100',()=>{const c=createDefaultCharacter('Test','test-3');c.needs.energy=98;expect(applyActivity(c,'sleep').character.needs.energy).toBe(100);});
 it('drains needs gradually',()=>{const c=createDefaultCharacter('Test','test-4'),updated=tickCharacter(c,60);expect(updated.needs.hunger).toBeLessThan(c.needs.hunger);expect(updated.needs.energy).toBeLessThan(c.needs.energy);});
 it('rolls calendar at midnight',()=>{const w={...createDefaultWorld(),day:2,minuteOfDay:1430},n=tickWorld(w,20);expect(n.day).toBe(3);expect(n.minuteOfDay).toBe(10);});
 it('formats clock',()=>{expect(formatGameTime(480)).toBe('08:00');expect(formatGameTime(1507)).toBe('01:07');});
 it('requires elapsed time to finish an activity',()=>{const w=startActivity(createDefaultWorld(),'sleep'),half=advanceActivity(w,60);expect(half.world.currentActivity?.remainingMinutes).toBe(60);expect(half.completed).toBeUndefined();const done=advanceActivity(half.world,60);expect(done.world.currentActivity).toBeUndefined();expect(done.completed?.id).toBe('sleep');});
 it('prevents overlapping or unknown tasks',()=>{const w=startActivity(createDefaultWorld(),'study');expect(()=>startActivity(w,'draw')).toThrow('Já existe uma atividade');expect(()=>startActivity(createDefaultWorld(),'wrong')).toThrow('Atividade desconhecida');});
 it('keeps activity reward function explicit',()=>{const c=createDefaultCharacter('Test','test-5'),result=applyActivityEffects(c,'study');expect(result.character.skills.programming.xp).toBe(28);expect(result.character.needs.energy).toBe(c.needs.energy-7);expect(ACTIVITIES.study.duration).toBe(60);});
 it('adds hygiene, gardening and music activities',()=>{
  expect(ACTIVITIES.shower.duration).toBe(25);
  expect(ACTIVITIES.shower.effects.hygiene).toBe(42);
  expect(ACTIVITIES.garden.skillRewards?.gardening).toBe(18);
  expect(ACTIVITIES.music.skillRewards?.music).toBe(15);
 });
 it('awards XP only when a timed activity completes',()=>{
  const c=createDefaultCharacter('Test','test-6'),w=startActivity(createDefaultWorld(),'garden');
  const half=advanceActivity(w,20);
  expect(half.completed).toBeUndefined();
  expect(c.skills.gardening.xp).toBe(0);
  const done=advanceActivity(half.world,15);
  expect(done.completed?.id).toBe('garden');
  expect(applyActivityEffects(c,'garden').character.skills.gardening.xp).toBe(18);
 });
 it('does not advance simulation for invalid elapsed time',()=>{
  const w=createDefaultWorld(),c=createDefaultCharacter('Test','test-7');
  expect(tickWorld(w,0)).toBe(w);
  expect(tickCharacter(c,Number.NaN)).toBe(c);
 });
 it('restores movement after reopening a legacy save paused by the old Build Mode',()=>{
  const legacy={...createDefaultWorld(),paused:true};
  delete legacy.pauseStateVersion;
  const restored=restoreWorldAfterReload(legacy);
  expect(restored.paused).toBe(false);
  expect(restored.pauseStateVersion).toBe(1);
  expect(restored.buildModePreviousPaused).toBeUndefined();
 });

 it('preserves a manual pause in a save using the current pause-state version',()=>{
  const manuallyPaused={...createDefaultWorld(),paused:true};
  expect(restoreWorldAfterReload(manuallyPaused).paused).toBe(true);
 });
 it('restores the real pause state after reopening during the new Build Mode',()=>{
  const unpausedBeforeBuild={...createDefaultWorld(),paused:true,buildModePreviousPaused:false};
  const restored=restoreWorldAfterReload(unpausedBeforeBuild);
  expect(restored.paused).toBe(false);
  expect(restored.buildModePreviousPaused).toBeUndefined();

  const pausedBeforeBuild={...createDefaultWorld(),paused:true,buildModePreviousPaused:true};
  expect(restoreWorldAfterReload(pausedBeforeBuild).paused).toBe(true);
 });

});