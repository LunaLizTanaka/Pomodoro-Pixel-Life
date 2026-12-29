import {describe,expect,it} from 'vitest';
import {
  findNearestWalkablePoint,
  findPathAroundColliders,
  isPositionBlocked,
  moveWithFurnitureCollisions,
  ROOM_WALK_BOUNDS,
  type Collider2D
} from '../src/game/collision';

describe('furniture collision and navigation',()=>{
  const bed: Collider2D = {id:'bed',minX:-2.76,maxX:-0.94,minZ:-2.73,maxZ:-0.43};

  it('does not retain blockers from the removed demonstration furniture',()=>{
    expect(isPositionBlocked({x:-1.85,z:-1.58})).toBe(false);
    expect(isPositionBlocked({x:1.8,z:-2.2})).toBe(false);
    expect(isPositionBlocked({x:-2.75,z:1.7})).toBe(false);
  });


  it('lets the character cross the former demo-furniture areas in the empty room',()=>{
    const start={x:-1.85,z:.2};
    const moved=moveWithFurnitureCollisions(start,{x:0,z:-2},undefined,[]);
    expect(moved.z).toBeLessThan(-1.5);
    expect(moved.x).toBeCloseTo(start.x);
  });

  it('blocks only the footprint of furniture that is actually present',()=>{
    expect(isPositionBlocked({x:-1.85,z:-1.58},undefined,[bed])).toBe(true);
    expect(isPositionBlocked({x:-1.85,z:-.14},undefined,[bed])).toBe(false);
  });

  it('stops movement before entering an occupied footprint',()=>{
    const moved=moveWithFurnitureCollisions({x:-1.85,z:.2},{x:0,z:-2},undefined,[bed]);
    expect(moved.z).toBeGreaterThan(-.23);
    expect(isPositionBlocked(moved,undefined,[bed])).toBe(false);
  });

  it('slides alongside an obstacle when one movement axis remains free',()=>{
    const plant: Collider2D={id:'plant',minX:-2.5,maxX:-2.1,minZ:-.2,maxZ:.35};
    const moved=moveWithFurnitureCollisions({x:-2.8,z:0},{x:1,z:0},undefined,[plant]);
    expect(isPositionBlocked(moved,undefined,[plant])).toBe(false);
    expect(moved.x).toBeLessThan(-2.5);
  });

  it('finds a nearby free floor position when a tap lands on an object',()=>{
    const point=findNearestWalkablePoint({x:-1.85,z:-1.58},undefined,1.2,[bed]);
    expect(point).not.toBeNull();
    expect(isPositionBlocked(point!,undefined,[bed])).toBe(false);
    expect(Math.hypot(point!.x+1.85,point!.z+1.58)).toBeLessThan(1.3);
  });

  it('returns null instead of returning an unreachable blocked point',()=>{
    const wall: Collider2D={id:'wall',minX:-.15,maxX:.15,minZ:-1,maxZ:1};
    const narrowBounds={minX:-1,maxX:1,minZ:-1,maxZ:1};
    const point=findNearestWalkablePoint({x:0,z:0},undefined,.1,[wall],narrowBounds);
    expect(point).toBeNull();
  });

  it('walks straight through the completely empty starter room',()=>{
    const route=findPathAroundColliders({x:-2,z:0},{x:2,z:0},undefined,[],ROOM_WALK_BOUNDS);
    expect(route).toEqual([{x:2,z:0}]);
  });

  it('routes around furniture instead of getting stuck against it',()=>{
    const obstacle:Collider2D={id:'large-sofa',minX:-.45,maxX:.45,minZ:-.5,maxZ:.5};
    const route=findPathAroundColliders({x:-1.5,z:0},{x:1.5,z:0},undefined,[obstacle],ROOM_WALK_BOUNDS);
    expect(route).not.toBeNull();
    expect(route!.length).toBeGreaterThan(1);
    let previous={x:-1.5,z:0};
    for(const point of route!){
      expect(isPositionBlocked(point,undefined,[obstacle])).toBe(false);
      const steps=Math.ceil(Math.hypot(point.x-previous.x,point.z-previous.z)/.04);
      for(let i=0;i<=steps;i++){
        const t=i/Math.max(1,steps);
        expect(isPositionBlocked({
          x:previous.x+(point.x-previous.x)*t,
          z:previous.z+(point.z-previous.z)*t
        },undefined,[obstacle])).toBe(false);
      }
      previous=point;
    }
    expect(route!.at(-1)).toEqual({x:1.5,z:0});
  });

  it('does not cut diagonally through a continuous furniture barrier',()=>{
    const wall:Collider2D={id:'wall',minX:-.15,maxX:.15,minZ:-3,maxZ:3};
    const bounds={minX:-1,maxX:1,minZ:-2,maxZ:2};
    const route=findPathAroundColliders({x:-.55,z:0},{x:.55,z:0},undefined,[wall],bounds);
    expect(route).toBeNull();
  });

  it('rejects invalid positions and keeps navigation inside the room',()=>{
    expect(isPositionBlocked({x:Number.NaN,z:0},undefined,[])).toBe(true);
    const route=findPathAroundColliders({x:0,z:0},{x:99,z:0},undefined,[],ROOM_WALK_BOUNDS);
    expect(route).not.toBeNull();
    for(const point of route!) {
      expect(point.x).toBeGreaterThanOrEqual(ROOM_WALK_BOUNDS.minX);
      expect(point.x).toBeLessThanOrEqual(ROOM_WALK_BOUNDS.maxX);
      expect(point.z).toBeGreaterThanOrEqual(ROOM_WALK_BOUNDS.minZ);
      expect(point.z).toBeLessThanOrEqual(ROOM_WALK_BOUNDS.maxZ);
    }
  });
});
