import {describe,expect,it} from 'vitest';
import {standardPitchedLayout} from './standard-pitched-layout';
import {autoLayout} from './auto-layout';
import {defaultModule} from './domain';
import {newVentilator,ventilatorBodies} from './roof-ventilator';
import {newRoof} from './roof-project';
import {parseWorkspace} from './workspace-file';

const roof={width:40,depth:40};
const gable={kind:'gable' as const,axis:'z' as const,high:1 as const,percent:15,eave:3};
const base={portrait:true,tilt:0,gap:.02,rowGap:.3,maxColumns:30,tableRows:1,edge:.5,ridgeEdge:.5,ridgeDirectionEdge:.5,alignment:'center' as const,module:defaultModule,pitch:gable,slopeFromEave:true};

// A ventilator drawn in the middle of the lower slope (z=-10) splits it into
// an eave segment (z<-10) and a ridge segment (z>-10).
const midVent=()=>{
 const v=newVentilator({x:-18,z:-10},{x:18,z:-10},1);
 v.widthLeft=1;v.widthRight=1;v.linked=true;v.panels=false;
 return v;
};
const objects=ventilatorBodies([midVent()]);

describe('ventilator splits slope into eave/ridge row segments',()=>{
 it('uses separate connected-row counts on each side of the ventilator',()=>{
  const eaveFirst=standardPitchedLayout(roof,objects,{...base,sideEaveRows:[2,2],sideRidgeRows:[1,1]});
  const ridgeFirst=standardPitchedLayout(roof,objects,{...base,sideEaveRows:[1,1],sideRidgeRows:[2,2]});
  const lower=(r:typeof eaveFirst)=>r.arrays.filter(a=>a.z<0).sort((a,b)=>a.z-b.z);
  // Pure eave segment (far from the ventilator keepout) uses the eave setting.
  const eaveRows=lower(eaveFirst).filter(a=>a.z<-15).map(a=>a.rows);
  expect(eaveRows.length).toBeGreaterThan(0);
  expect(eaveRows.every(n=>n===2)).toBe(true);
  // Ridge segment contains at least one band using the ridge setting; remaining
  // bands may be shortened by the ventilator keepout or limited ridge space.
  expect(lower(eaveFirst).some(a=>a.z>-9&&a.rows===1)).toBe(true);
  expect(lower(ridgeFirst).some(a=>a.z>-9&&a.rows===2)).toBe(true);
  // Swapping the two segment settings changes the layout.
  expect(lower(eaveFirst).map(a=>`${a.z.toFixed(2)}:${a.rows}`)).not.toEqual(lower(ridgeFirst).map(a=>`${a.z.toFixed(2)}:${a.rows}`));
 });

 it('falls back to sideTableRows for segments left at 0',()=>{
  const fallback=standardPitchedLayout(roof,objects,{...base,sideTableRows:[3,3],sideEaveRows:[0,0],sideRidgeRows:[0,0]});
  const plain=standardPitchedLayout(roof,objects,{...base,sideTableRows:[3,3]});
  expect(fallback.arrays.map(a=>[a.z,a.rows])).toEqual(plain.arrays.map(a=>[a.z,a.rows]));
 });

 it('has no effect when the roof has no ventilator',()=>{
  const plain=standardPitchedLayout(roof,[],{...base,slopeFromEave:false});
  const segmented=standardPitchedLayout(roof,[],{...base,slopeFromEave:false,sideEaveRows:[2,2],sideRidgeRows:[1,1]});
  expect(segmented.count).toBe(plain.count);
  expect(segmented.arrays.map(a=>[a.z,a.rows])).toEqual(plain.arrays.map(a=>[a.z,a.rows]));
 });

 it('rejects invalid segment row counts',()=>{
  expect(()=>standardPitchedLayout(roof,objects,{...base,sideEaveRows:[7]})).toThrow();
  expect(()=>standardPitchedLayout(roof,objects,{...base,sideRidgeRows:[-1]})).toThrow();
 });

 it('works through autoLayout with the ventilator bodies as obstacles',()=>{
  const result=autoLayout(roof,objects,{...base,sideEaveRows:[2,2],sideRidgeRows:[1,1]});
  expect(result.count).toBeGreaterThan(0);
  expect(result.arrays.some(a=>a.rows===2)).toBe(true);
 });
});

describe('ventilator segment rows persistence',()=>{
 it('keeps segment row counts through workspace save/load',()=>{
  const r={...newRoof(),roof,layoutOptions:{...base,sideEaveRows:[2,1],sideRidgeRows:[1,3]}};
  const file=JSON.stringify({version:3,name:'气楼分段',roofs:[r],activeId:r.id,solarHour:11,backgroundColor:'#ffffff',groundColor:'#000000'});
  const loaded=parseWorkspace(file);
  expect(loaded.roofs[0].layoutOptions.sideEaveRows).toEqual([2,1]);
  expect(loaded.roofs[0].layoutOptions.sideRidgeRows).toEqual([1,3]);
 });

 it('rejects invalid segment rows on load',()=>{
  const r={...newRoof(),roof,layoutOptions:{...base,sideEaveRows:[9]}};
  const file=JSON.stringify({version:3,name:'坏数据',roofs:[r],activeId:r.id,solarHour:11,backgroundColor:'#ffffff',groundColor:'#000000'});
  expect(()=>parseWorkspace(file)).toThrow();
 });
});
