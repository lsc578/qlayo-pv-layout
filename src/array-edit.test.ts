import {describe,expect,it} from 'vitest';
import {defaultArrays} from './domain';
import {applyArrayEdit,validateArrayEdit} from './array-edit';

const base=()=>({...defaultArrays()[0],module:{width:1.134,length:2.278,power:550,gap:.02}});

describe('array parameter editing',()=>{
 it('applies a patch while keeping identity and trimming the name',()=>{
  const next=applyArrayEdit(base(),{name:'  阵列 A  ',rows:4,columns:8});
  expect(next.name).toBe('阵列 A');
  expect(next.id).toBe(base().id);
  expect(next.rows).toBe(4);
  expect(next.columns).toBe(8);
 });
 it('accepts a valid edited array',()=>{
  expect(validateArrayEdit(applyArrayEdit(base(),{rows:4,columns:8,tilt:25,rowGap:.5,module:{width:1.134,length:2.278,power:550,gap:.03}}))).toBeNull();
 });
 it('rejects empty name, fractional counts and illegal angles',()=>{
  expect(validateArrayEdit(applyArrayEdit(base(),{name:'  '}))).not.toBeNull();
  expect(validateArrayEdit(applyArrayEdit(base(),{rows:2.5}))).not.toBeNull();
  expect(validateArrayEdit(applyArrayEdit(base(),{columns:0}))).not.toBeNull();
  expect(validateArrayEdit(applyArrayEdit(base(),{tilt:80}))).not.toBeNull();
 });
 it('rejects negative gaps and too many panels',()=>{
  expect(validateArrayEdit(applyArrayEdit(base(),{module:{width:1.134,length:2.278,power:550,gap:-1}}))).not.toBeNull();
  expect(validateArrayEdit(applyArrayEdit(base(),{rows:100,columns:101}))).not.toBeNull();
 });
});
