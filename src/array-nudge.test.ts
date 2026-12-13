import {describe,expect,it} from 'vitest';
import {arrayPitch} from './array-snap';
import {arraySlopeIndex,fixedArrayObstacles,mergeSlopeRefill,NUDGE_STEP,nudgeArray,offsetArray} from './array-nudge';
import {defaultModule,footprint,initial,type PVArray} from './domain';
import type {RoofPitch} from './pitched-roof';

const arr=(patch:Partial<PVArray>={}):PVArray=>({...initial,id:'a',name:'阵列 1',module:{...defaultModule},portrait:true,connectedRows:true,rows:1,columns:6,tilt:0,x:0,z:0,...patch});

describe('nudgeArray',()=>{
 it('moves right by a fine free step along the array axis (no seam snapping)',()=>{
  const a=arr(),next=nudgeArray(a,'right');
  expect(next.x-a.x).toBeCloseTo(NUDGE_STEP,6);
  expect(next.z-a.z).toBeCloseTo(0,6);
 });
 it('moves left/up/down by a fine step and keeps other coordinates',()=>{
  const a=arr({x:10,z:-5});
  expect(nudgeArray(a,'left').x).toBeCloseTo(10-NUDGE_STEP,6);
  expect(nudgeArray(a,'up').z).toBeCloseTo(-5-NUDGE_STEP,6);
  expect(nudgeArray(a,'down').z).toBeCloseTo(-5+NUDGE_STEP,6);
 });
 it('supports multiple steps and rotated arrays',()=>{
  const a=arr({azimuth:90}),p=arrayPitch(a),next=nudgeArray(a,'right',3);
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  expect(next.x-a.x).toBeCloseTo(3*NUDGE_STEP*c,6);
  expect(next.z-a.z).toBeCloseTo(-3*NUDGE_STEP*s,6);
 });
 it('can snap to the seam grid when explicitly requested',()=>{
  const a=arr(),p=arrayPitch(a),next=nudgeArray(a,'right',Math.round(p.x/NUDGE_STEP),true);
  expect(next.x-a.x).toBeCloseTo(p.x,6);
 });
 it('does not mutate the source array',()=>{
  const a=arr();nudgeArray(a,'right');expect(a.x).toBe(0);
 });
});

describe('offsetArray',()=>{
 it('applies an arbitrary offset exactly, without snapping',()=>{
  const a=arr(),next=offsetArray(a,0.37,1.13);
  expect(next.x-a.x).toBeCloseTo(0.37,6);
  expect(next.z-a.z).toBeCloseTo(1.13,6);
 });
 it('snaps to the seam grid only when explicitly requested',()=>{
  const a=arr(),p=arrayPitch(a),next=offsetArray(a,p.x*2.4,p.z*3.6,true);
  expect(next.x-a.x).toBeCloseTo(p.x*2,6);
  expect(next.z-a.z).toBeCloseTo(p.z*4,6);
 });
 it('ignores invalid offsets',()=>{
  const a=arr();expect(offsetArray(a,Number.NaN,1)).toEqual(a);
 });
});

describe('arraySlopeIndex',()=>{
 const roof={width:40,depth:20,x:0,z:0,yaw:0};
 it('returns 0 for flat roofs',()=>{
  expect(arraySlopeIndex(arr({z:8}),roof,undefined)).toBe(0);
 });
 it('splits gable sides at the ridge',()=>{
  const pitch:RoofPitch={kind:'gable',axis:'z',high:1,percent:20,eave:3.5};
  expect(arraySlopeIndex(arr({z:-4}),roof,pitch)).toBe(0);
  expect(arraySlopeIndex(arr({z:4}),roof,pitch)).toBe(1);
 });
 it('accounts for multiple spans',()=>{
  const pitch:RoofPitch={kind:'gable',axis:'z',high:1,percent:20,eave:3.5,spans:[{start:-10,end:0,percent:20},{start:0,end:10,percent:20}]};
  expect(arraySlopeIndex(arr({z:-7}),roof,pitch)).toBe(0);
  expect(arraySlopeIndex(arr({z:-2}),roof,pitch)).toBe(1);
  expect(arraySlopeIndex(arr({z:2}),roof,pitch)).toBe(2);
  expect(arraySlopeIndex(arr({z:7}),roof,pitch)).toBe(3);
 });
});

describe('fixedArrayObstacles + mergeSlopeRefill',()=>{
 const roof={width:40,depth:20,x:0,z:0,yaw:0};
 const pitch:RoofPitch={kind:'gable',axis:'z',high:1,percent:20,eave:3.5};
 it('turns fixed arrays into keep-outs',()=>{
  const a=arr({z:-4,id:'fixed-1'}),obs=fixedArrayObstacles([a],x=>x.name);
  expect(obs).toHaveLength(1);
  expect(obs[0].kind).toBe('keepout');
  expect(obs[0].height).toBe(0);
  expect(obs[0].x).toBe(a.x);
  expect(obs[0].z).toBe(a.z);
 });
 it('keeps other slopes and the fixed array, adds only fresh arrays on the fixed slope',()=>{
  const fixed=arr({z:-4,id:'fixed-1'});
  const other=arr({z:4,id:'other-1'});
  const overlap=arr({z:-4,id:'overlap',x:0});
  const gap=arr({z:-6,id:'gap',x:8});
  const merged=mergeSlopeRefill([fixed,other],[overlap,gap],new Set(['fixed-1']),roof,pitch);
  expect(merged.map(a=>a.id)).toEqual(['other-1','fixed-1','gap']);
  expect(footprint(merged[1])).toEqual(footprint(fixed));
 });
 it('returns a copy when no fixed ids are present',()=>{
  const a=arr();const merged=mergeSlopeRefill([a],[],new Set(),roof,pitch);
  expect(merged).toHaveLength(1);expect(merged).not.toBe([a][0]);
 });
});
