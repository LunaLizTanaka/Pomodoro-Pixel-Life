import {describe,expect,it} from 'vitest';
import {findNearestWalkablePoint,isPositionBlocked,moveWithFurnitureCollisions,ROOM_COLLIDERS} from '../src/game/collision';

describe('furniture collision and movement',()=>{
 it('blocks the character footprint inside the bed',()=>{
  expect(isPositionBlocked({x:-1.85,z:-1.58})).toBe(true);
 });
 it('keeps the character clear at the bed approach point',()=>{
  expect(isPositionBlocked({x:-1.85,z:-.14})).toBe(false);
 });
 it('stops movement before entering the bed footprint',()=>{
  const moved=moveWithFurnitureCollisions({x:-1.85,z:.2},{x:0,z:-2});
  expect(moved.z).toBeGreaterThan(-.23);
  expect(isPositionBlocked(moved)).toBe(false);
 });
 it('stops at the plant collider instead of moving through it',()=>{
  const moved=moveWithFurnitureCollisions({x:-2.2,z:.12},{x:-1,z:0});
  expect(isPositionBlocked(moved)).toBe(false);
  expect(moved.x).toBeGreaterThan(-2.36);
  expect(moved.x).toBeLessThan(-2.25);
 });
 it('finds a nearby free floor position when a tap lands on an object',()=>{
  const point=findNearestWalkablePoint({x:-1.85,z:-1.58});
  expect(isPositionBlocked(point)).toBe(false);
  expect(Math.hypot(point.x+1.85,point.z+1.58)).toBeLessThan(1.3);
 });
 it('declares colliders for the current main furniture and fixtures',()=>{
  const ids=new Set(ROOM_COLLIDERS.map(collider=>collider.id));
  for(const id of ['bed','desk','desk-chair','kitchen-counter','sofa','coffee-table','shower','sink','plant']){
   expect(ids.has(id)).toBe(true);
  }
 });
});
