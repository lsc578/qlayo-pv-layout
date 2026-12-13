import {describe,expect,it} from 'vitest';
import {makeRidgeFrame,toFrame,fromFrame} from './ridge-frame';
import {roofHeight,roofGradient,type RoofPitch} from './pitched-roof';
import {defaultModule} from './domain';
import {layoutRoof} from './roof-canopy-layout';
import {newRoof,type RoofDesign} from './roof-project';
import {MAX_PROJECT_PANELS} from './project-limits';
import {ridgeAngleDeg,rotateRidge} from './ridge-angle';
import {blankDocument,workspaceFromDocument} from './project-document';
import {parseWorkspace} from './workspace-file';
import {readModuleLibrary} from './saved-module-library';

const basePitch=(ridge?:{a:{x:number;z:number};b:{x:number;z:number}}):RoofPitch=>({kind:'gable',axis:'z',high:-1,percent:10,eave:8,...(ridge?{ridge}:{})});

describe('自定义屋脊线排布链路',()=>{
 it('无脊线时排布与正交屋面完全一致',()=>{
  const make=()=>({...newRoof('r'),roof:{width:30,depth:18},wallHeight:0,
   moduleSpec:{...defaultModule,kind:'standard' as const},
   layoutOptions:{portrait:true,tilt:0,edge:.5,ridgeEdge:.5,gap:1,maxColumns:100,tableRows:1,rowGap:0}} as RoofDesign);
  const a=make(),b=make();
  const opts={portrait:true,tilt:0,edge:.5,ridgeEdge:.5,gap:1,maxColumns:100,tableRows:1,rowGap:0,
   module:{...defaultModule,kind:'standard' as const},wallHeight:0,pitch:basePitch(),limit:MAX_PROJECT_PANELS};
  const a1=layoutRoof(a,opts,[]),b1=layoutRoof(b,opts,[]);
  expect(a1.count).toBe(b1.count);
  expect(a1.arrays.map(x=>({x:x.x,z:x.z,az:x.azimuth}))).toEqual(b1.arrays.map(x=>({x:x.x,z:x.z,az:x.azimuth})));
 });

 it('自定义斜脊排布成功，且阵列沿脊线框架贴合高度场',()=>{
  const ridge={a:{x:-12,z:-5},b:{x:12,z:5}};
  const pitch=basePitch(ridge);
  const region:RoofDesign={...newRoof('r'),roof:{width:30,depth:18},wallHeight:0,
   moduleSpec:{...defaultModule,kind:'standard' as const},pitch,
   layoutOptions:{portrait:true,tilt:0,edge:.5,ridgeEdge:.5,gap:1,maxColumns:100,tableRows:1,rowGap:0}};
  const opts={...region.layoutOptions,module:region.moduleSpec,wallHeight:0,pitch,limit:MAX_PROJECT_PANELS};
  const result=layoutRoof(region,opts,[]);
  expect(result.count).toBeGreaterThan(0);
  // Every array's local position must map into the ridge frame, where the canonical height field applies.
  const frame=makeRidgeFrame(region.roof,pitch);
  expect(frame.active).toBe(true);
  for(const a of result.arrays){
   expect(Number.isFinite(a.x)&&Number.isFinite(a.z)).toBe(true);
   const q=toFrame(a,frame);
   expect(Math.abs(q.x)<=frame.roof.width/2+.5).toBe(true);
   expect(Math.abs(q.z)<=frame.roof.depth/2+.5).toBe(true);
   // Surface height equals canonical roof height at the array centre (within skin offset tolerance).
   const h=roofHeight(frame.roof,frame.pitch,q.x,q.z);
   expect(Math.abs(a.surface!.height-h)).toBeLessThan(.1);
   // Round trip returns the stored position.
   const back=fromFrame(q,frame);
   expect(back.x).toBeCloseTo(a.x,5);expect(back.z).toBeCloseTo(a.z,5);
  }
 });

 it('组件坡度向量 surface 随屋脊角度旋转（不只是位置）',()=>{
  // A diagonal ridge must rotate the panel slope vector too, otherwise the 3D tilt stays axis-aligned
  // even though positions/azimuth rotate. Regression test for the sx/sz field-mapping bug.
  const ridge={a:{x:-12,z:-5},b:{x:12,z:5}}; // angle = atan2(10,24) ≈ 22.62°
  const pitch=basePitch(ridge);
  const region:RoofDesign={...newRoof('r'),roof:{width:30,depth:18},wallHeight:0,
   moduleSpec:{...defaultModule,kind:'standard' as const},pitch,
   layoutOptions:{portrait:true,tilt:0,edge:.5,ridgeEdge:.5,gap:1,maxColumns:100,tableRows:1,rowGap:0}};
  const opts={...region.layoutOptions,module:region.moduleSpec,wallHeight:0,pitch,limit:MAX_PROJECT_PANELS};
  const result=layoutRoof(region,opts,[]);
  expect(result.arrays.length).toBeGreaterThan(0);
  for(const a of result.arrays){
   // Canonical slope is (0,±0.1); after rotating by -angle it must gain a nonzero x component.
   expect(Math.abs(a.surface!.sx)).toBeGreaterThan(0.02);
   expect(Math.abs(a.surface!.sz)).toBeGreaterThan(0.05);
   // Magnitude preserved under a pure rotation.
   expect(Math.hypot(a.surface!.sx,a.surface!.sz)).toBeCloseTo(0.1,5);
  }
  // A 90° ridge maps the whole slope onto x, leaving sz≈0.
  const upright={a:{x:0,z:-8},b:{x:0,z:8}};
  const p2=basePitch(upright),r2:RoofDesign={...region,pitch:p2};
  const res2=layoutRoof(r2,{...opts,pitch:p2},[]);
  for(const a of res2.arrays){
   expect(Math.abs(a.surface!.sx)).toBeCloseTo(0.1,5);
   expect(Math.abs(a.surface!.sz)).toBeLessThan(1e-6);
  }
 });

 it('阵列沿屋脊同向布置，方位角必须是 180°+脊线角而不是镜像的 180°−脊线角',()=>{
  // Three.js rotates an array group around +Y by (180 - azimuth), which
  // corresponds to an x-axis direction of (azimuth - 180) in the x/z plane.
  // The array columns must run along the custom ridge, so azimuth = 180 + θ.
  for(const degrees of [3.93,22.62,-18.4]){
   const horizontal={a:{x:-10,z:0},b:{x:10,z:0}};
   const ridge=rotateRidge(horizontal,degrees);
   const pitch=basePitch(ridge);
   const region:RoofDesign={...newRoof('r'),roof:{width:42,depth:14},wallHeight:0,
     moduleSpec:{...defaultModule,kind:'standard' as const},pitch,
     layoutOptions:{portrait:true,tilt:0,edge:.5,ridgeEdge:.5,gap:1,maxColumns:18,tableRows:1,rowGap:0}} as RoofDesign;
   const opts={...region.layoutOptions,module:region.moduleSpec,wallHeight:0,pitch,limit:MAX_PROJECT_PANELS};
   const result=layoutRoof(region,opts,[]);
   expect(result.arrays.length).toBeGreaterThan(0);
   const theta=ridgeAngleDeg(ridge);
   const expected=((180+theta)%360+360)%360;
   for(const array of result.arrays){
    const delta=((array.azimuth-expected+540)%360)-180;
    expect(Math.abs(delta)).toBeLessThan(.01);
   }
  }
 });

 it('数值输入屋脊角度会真正改变组件排布方向',()=>{
  const ridge={a:{x:-20,z:-1},b:{x:20,z:1}};
  const pitch=basePitch(ridge);
  const region:RoofDesign={...newRoof('r'),roof:{width:42,depth:14},wallHeight:0,
   moduleSpec:{...defaultModule,kind:'standard' as const},
   layoutOptions:{portrait:true,tilt:0,edge:.5,ridgeEdge:.5,gap:1,maxColumns:18,tableRows:1,rowGap:0}} as RoofDesign;
  const opts={portrait:true,tilt:0,edge:.5,ridgeEdge:.5,gap:1,maxColumns:18,tableRows:1,rowGap:0,
   module:{...defaultModule,kind:'standard' as const},wallHeight:0,pitch,limit:MAX_PROJECT_PANELS};
  const horizontal=layoutRoof(region,opts,[]);
  const nearFlat=ridgeAngleDeg(pitch.ridge!);
  expect(Math.abs(nearFlat)).toBeLessThan(10);

  const rotatedPitch={...pitch,ridge:rotateRidge(pitch.ridge!,90)};
  const vertical=layoutRoof(region,{...opts,pitch:rotatedPitch},[]);
  expect(Math.abs(ridgeAngleDeg(rotatedPitch.ridge!))).toBeCloseTo(90,1);

  // Component long-edge direction must turn ~90° when the ridge rotates ~90°.
  const az0=horizontal.arrays[0]?.azimuth??0, az90=vertical.arrays[0]?.azimuth??0;
  let delta=Math.abs(((az90-az0)%360+360)%360);
  if(delta>180)delta=360-delta;
  expect(delta).toBeGreaterThan(60);
 });

 it('自定义屋脊随项目保存重开完整保留且通过校验',()=>{
  const ridge={a:{x:-12,z:-5},b:{x:12,z:5}};
  const pitch=basePitch(ridge);
  const draft=blankDocument(readModuleLibrary());
  const region:RoofDesign={...draft.roofs[0],name:'r',roof:{width:30,depth:18},pitch};
  const doc={...draft,name:'自定义屋脊',roofs:[region],activeId:region.id,hasRegions:true};
  const restored=parseWorkspace(JSON.stringify(workspaceFromDocument(doc))).roofs[0];
  expect(restored.pitch?.ridge).toEqual(ridge);
 });

 it('框架内梯度指向下坡且垂直于脊线',()=>{
  const ridge={a:{x:-12,z:-5},b:{x:12,z:5}};
  const frame=makeRidgeFrame({width:30,depth:18},basePitch(ridge));
  const g=roofGradient(frame.pitch,0,frame.pitch.spans![0].ridgeAt!+2);
  // canonical frame axis is z, so gradient has only a z component
  expect(g.sx).toBeCloseTo(0,6);
  expect(Math.abs(g.sz)).toBeCloseTo(.1,6);
 });
});
