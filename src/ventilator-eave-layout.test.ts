import {describe,expect,it} from 'vitest';
import {autoLayout} from './auto-layout';
import {layoutRoof} from './roof-canopy-layout';
import {corners,defaultModule,footprint,type PVArray} from './domain';
import {newRoof} from './roof-project';
import {newVentilator,ventilatorBodies} from './roof-ventilator';
import {standardPitchedLayout} from './standard-pitched-layout';
import {pitchedLayout} from './pitched-roof';

const roof={width:30,depth:40};
const gable={kind:'gable' as const,axis:'z' as const,high:1 as const,percent:15,eave:3,spans:[
 {start:-20,end:0,percent:15},{start:0,end:20,percent:15},
]};
const single={kind:'single' as const,axis:'z' as const,high:1 as const,percent:15,eave:3};
const base={portrait:true,tilt:0,gap:.02,rowGap:.5,maxColumns:20,tableRows:3,edge:.5,ridgeEdge:.5,ridgeDirectionEdge:.5,alignment:'center' as const,module:defaultModule};
const vent=(width=1)=>{
 const v=newVentilator({x:-14,z:0},{x:14,z:0},1);
 v.widthLeft=width;v.widthRight=width;v.linked=true;v.panels=false;
 return v;
};
const extent=(arrays:PVArray[])=>{
 const points=arrays.flatMap(a=>corners(footprint(a)));
 return {min:Math.min(...points.map(p=>p.z)),max:Math.max(...points.map(p=>p.z))};
};

describe('ventilator eave-first layout',()=>{
 it('starts bands at the eaves when slopeFromEave is set',()=>{
  const objects=ventilatorBodies([vent()]);
  const ridge=standardPitchedLayout(roof,objects,{...base,pitch:gable});
  const eave=standardPitchedLayout(roof,objects,{...base,pitch:gable,slopeFromEave:true});
  // Ridge-first leaves the eave strip unused; eave-first occupies it.
  expect(extent(ridge.arrays).max).toBeLessThan(extent(eave.arrays).max-1);
  expect(extent(ridge.arrays).min).toBeGreaterThan(extent(eave.arrays).min+1);
 });

 it('keeps the original ridge-first order when the flag is absent',()=>{
  const objects=ventilatorBodies([vent()]);
  const a=standardPitchedLayout(roof,objects,{...base,pitch:gable});
  const b=standardPitchedLayout(roof,objects,{...base,pitch:gable,slopeFromEave:false});
  expect(a.arrays.map(x=>[x.z,x.rows,x.columns])).toEqual(b.arrays.map(x=>[x.z,x.rows,x.columns]));
 });

 it('reads slope starts as distance from the eave in reverse mode',()=>{
  const objects=ventilatorBodies([vent()]);
  const options={...base,pitch:gable,slopeFromEave:true};
  const atEave=standardPitchedLayout(roof,objects,{...options,sideStarts:[null,null,null,null]});
  const inset=standardPitchedLayout(roof,objects,{...options,sideStarts:[3,null,null,null]});
  const low=(result:typeof atEave)=>Math.min(...result.arrays.filter(a=>a.z<0).map(a=>extent([a]).min));
  // Inset from the eave must move the first band away from the eave edge.
  expect(low(inset)).toBeGreaterThan(low(atEave)+.4);
 });

 it('reverses lightweight pitched layouts too',()=>{
  const options:any={portrait:true,edge:.5,ridgeEdge:.5,alignment:'left',gap:.02,rowGap:.3,tableRows:2,pitch:single,module:{...defaultModule,kind:'lightweight'}};
  const ridge=pitchedLayout(roof,[],options);
  const eave=pitchedLayout(roof,[],{...options,slopeFromEave:true});
  // The unused strip moves from the low-eave end to the high-eave end.
  expect(extent(ridge.arrays).min).toBeGreaterThan(extent(eave.arrays).min);
  expect(extent(ridge.arrays).max).toBeGreaterThan(extent(eave.arrays).max);
 });

 it('auto-detects a ventilator on the roof and reverses layoutRoof output',()=>{
  const r={...newRoof(),roof,pitch:gable,moduleSpec:defaultModule,ventilators:[vent()]};
  const plain={...r,ventilators:[]};
  const options:any={...base,pitch:gable};
  const noVent=layoutRoof(plain,options,[]);
  const withVent=layoutRoof(r,options,[]);
  const roofOnly=(result:typeof noVent)=>result.arrays.filter(a=>!a.id.includes('-top-'));
  // Without a ventilator the layout starts at the ridge; with one it reaches the eave.
  expect(extent(roofOnly(withVent)).max).toBeGreaterThan(extent(roofOnly(noVent)).max+1);
 });
});
