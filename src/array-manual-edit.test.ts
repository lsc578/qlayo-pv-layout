import {describe,expect,it} from 'vitest';
import {defaultArrays,footprint,nextArrayName,arrayStep,copyArray,type PVArray} from './domain';

describe('manual array editing helpers',()=>{
 it('generates unique names without clobbering existing arrays',()=>{
  const used=new Set(defaultArrays().map(a=>a.name));
  const n1=nextArrayName('阵列 01',used);
  expect(n1).not.toBe(defaultArrays()[0].name);
  used.add(n1);
  expect(nextArrayName('阵列 01',used)).not.toBe(n1);
 });
 it('copies an array with a new id, name and offset',()=>{
  const src=defaultArrays()[0];
  const step=arrayStep(src);
  const copy=copyArray(src,'new-id','阵列 99');
  expect(copy.id).toBe('new-id');
  expect(copy.name).toBe('阵列 99');
  expect(copy.x).toBe(src.x+1);
  expect(step.x).toBeGreaterThanOrEqual(1);
  expect(copy.rows).toBe(src.rows);
  expect(copy.columns).toBe(src.columns);
 });
 it('footprint reflects a moved array position',()=>{
  const src:PVArray={...defaultArrays()[0],x:10,z:20};
  const moved={...src,x:src.x+5,z:src.z+3};
  expect(footprint(moved).x).toBeCloseTo(footprint(src).x+5,7);
  expect(footprint(moved).z).toBeCloseTo(footprint(src).z+3,7);
 });
});
