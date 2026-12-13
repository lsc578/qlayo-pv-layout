import {describe,expect,it} from 'vitest';
import {defaultArrays} from './domain';
import {arrayPitch,findArrayAt,snapToArrayGrid} from './array-snap';

const base=()=>({...defaultArrays()[0],x:0,z:0,rows:3,columns:6,tilt:0,rowGap:0,connectedRows:undefined,azimuth:180,portrait:true});

describe('panel seam snapping',()=>{
 it('uses the module centre-to-centre pitch on both axes',()=>{
  const p=arrayPitch(base());
  expect(p.x).toBeCloseTo(1.134+.02,6);
  expect(p.z).toBeCloseTo(2.278,6);
  expect(p.yaw).toBeCloseTo(0,6);
 });
 it('uses the projected pitch for connected rows',()=>{
  const p=arrayPitch({...base(),connectedRows:true,tilt:60});
  expect(p.z).toBeCloseTo((2.278+.02)*Math.cos(Math.PI/3),6);
 });
 it('uses the designed row gap on flat roofs',()=>{
  const p=arrayPitch({...base(),rowGap:1.5});
  expect(p.z).toBeCloseTo(2.278+1.5,6);
 });
 it('uses the projected pitch on roof-following arrays',()=>{
  const p=arrayPitch({...base(),surface:{sx:0,sz:.5,height:3}});
  expect(p.z).toBeCloseTo((2.278+.02)/Math.sqrt(1+.25),6);
 });
 it('snaps to the nearest grid crossing',()=>{
  const p=arrayPitch(base()),origin={x:10,z:20};
  expect(snapToArrayGrid({x:10.4,z:20.4},origin,p)).toEqual({x:10,z:20});
  expect(snapToArrayGrid({x:11.6,z:22.8},origin,p).x).toBeCloseTo(10+p.x,6);
  expect(snapToArrayGrid({x:11.6,z:22.8},origin,p).z).toBeCloseTo(20+p.z,6);
 });
 it('snaps along the rotated array axes',()=>{
  const p=arrayPitch({...base(),azimuth:90}),origin={x:0,z:0};
  // yaw = 90°: array columns run along -z, rows along +x.
  const snapped=snapToArrayGrid({x:2.3,z:-1.15},origin,p);
  expect(snapped.x).toBeCloseTo(p.z,6);
  expect(snapped.z).toBeCloseTo(-p.x,6);
 });
 it('finds the array under a point even when the canvas hit test reports the roof edge',()=>{
  const a={...base(),id:'a',name:'阵列 01',x:5,z:3};
  expect(findArrayAt({x:5,z:3},[a],{x:0,z:0,yaw:0})?.id).toBe('a');
  expect(findArrayAt({x:50,z:50},[a],{x:0,z:0,yaw:0})).toBeUndefined();
 });
});
