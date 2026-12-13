import {describe,expect,it} from 'vitest';
import {pitchedShadowZones} from './pitched-shadow-zones';
import {equalGableSpans,type RoofPitch} from './pitched-roof';
import {insideConvex} from './shadow-zones';

describe('gable parapet shadow at the eaves',()=>{
 for(const axis of ['x','z'] as const){
  for(const spans of [1,3]){
   it(`bounds missed rays for ${spans} span(s) along ${axis}`,()=>{
    const roof={width:60,depth:60};
    const pitch:RoofPitch={kind:'gable',axis,high:1,percent:5,eave:4,
     spans:equalGableSpans(roof,axis,spans,5)};
    const yaw=axis==='x'?0:Math.PI/2;
    const zones=pitchedShadowZones(roof,[],pitch,yaw,[{x:1,y:1,z:1},{x:-1,y:1,z:1}],0,1);
    const upstreamWall=zones.find(z=>z.id===(axis==='x'?'shadow-wall-1':'shadow-wall-2'))!;
    // Both oblique rays leave the roof at one end of this wall. Between
    // the endpoints their real shadows must still cover the nearby roof.
    const inward=(d:number)=>axis==='x'?{x:0,z:30-d}:{x:-30+d,z:0};
    expect(insideConvex(inward(.5),upstreamWall.points)).toBe(true);
    const maxDepth=1+.025+30/spans*.05+.2;
    for(const p of upstreamWall.points)expect(axis==='x'?30-p.z:p.x+30).toBeLessThanOrEqual(maxDepth+1e-6);
   });
  }
 }
});

