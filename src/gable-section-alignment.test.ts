import {expect,it} from 'vitest';
import {autoLayout,type LayoutOptions} from './auto-layout';
import {corners,defaultModule,footprint,geometry,overlaps,type Obstacle} from './domain';

const roof={width:40,depth:18};
const options:LayoutOptions={portrait:true,tilt:0,edge:.5,ridgeEdge:.5,gap:1,maxColumns:100,tableRows:1,rowGap:0,
 module:{...defaultModule,kind:'standard'},alignment:'center',wallHeight:0,pitch:{kind:'gable',axis:'z',high:1,percent:5,eave:5}};
const passage=(x:number):Obstacle=>({id:String(x),name:'检修通道',kind:'keepout',x,z:0,width:1,depth:18,height:0,yaw:0});
function columnCenters(objects:Obstacle[],edge=.5){
 const {arrays}=autoLayout(roof,objects,{...options,edge});
 expect(arrays.every(a=>objects.every(o=>!overlaps(footprint(a),o)))).toBe(true);
 return [...new Set(arrays.flatMap(a=>geometry(a).panels.map(p=>Number((a.x+p.x).toFixed(6)))))].sort((a,b)=>a-b);
}

it('keeps the interior section aligned when the exterior setback changes',()=>{
 const strips=[passage(-10),passage(10)];
 const inner=(edge:number)=>columnCenters(strips,edge).filter(x=>Math.abs(x)<9.5);
 expect(inner(.5).length).toBeGreaterThan(2);
 expect(inner(.5)).toEqual(inner(1));
 const positions=inner(1);
 expect(positions[0]+positions.at(-1)!).toBeCloseTo(0);
});

it('retains the shared column grid when a keep-out strip only crosses part of the roof',()=>{
 const clear=columnCenters([]);
 const withNotch=columnCenters([{...passage(.35),z:-4,depth:5}]);
 expect(withNotch).toHaveLength(clear.length);
 const pitch=clear[1]-clear[0];
 for(let i=1;i<withNotch.length;i++)expect(withNotch[i]-withNotch[i-1]).toBeCloseTo(pitch,5);
});

it('maximizes capacity equally in edge and center modes around full-width strips and a ridge keep-out',()=>{
 const factory={width:47.2,depth:108};
 const mod={kind:'standard' as const,width:1.134,length:2.382,power:660,gap:.02};
 const strips=Array.from({length:7},(_,i)=>({
  id:`strip-${i}`,name:`strip-${i}`,kind:'keepout' as const,
  x:0,z:43.2-i*14.76,width:.76,depth:47.2,yaw:Math.PI/2,height:0,
 }));
 const ridgeKeepout={id:'ridge-keepout',name:'ridge-keepout',kind:'keepout' as const,x:0,z:0,width:3,depth:65.2,yaw:0,height:0};
 const objects=[...strips,ridgeKeepout];
 const opts:LayoutOptions={
  portrait:false,tilt:0,edge:.5,ridgeEdge:.5,gap:1,maxColumns:20,tableRows:2,rowGap:.5,
  module:mod,wallHeight:1.6,roofYaw:-Math.PI/2,shadowLatitude:34.7578,
  pitch:{kind:'gable',axis:'x',high:-1,percent:5.2,eave:1.6},
 };
 const centered=autoLayout(factory,objects,{...opts,alignment:'center'});
 const edged=autoLayout(factory,objects,{...opts,alignment:'edge'});
 expect(centered.count).toBeGreaterThan(990);
 expect(edged.count).toBe(centered.count);
 expect(centered.arrays.every(a=>objects.every(o=>!overlaps(footprint(a),o)))).toBe(true);
 // Both slopes start flush at the ridge setback in clear end bays, and symmetrically fill the outer sub-row beside the ridge keep-out.
 const leftEndNearRidge=centered.arrays.filter(a=>a.x<0&&a.x>-6&&Math.abs(a.z)>35);
 const rightEndNearRidge=centered.arrays.filter(a=>a.x>0&&a.x<6&&Math.abs(a.z)>35);
 expect(Math.max(...leftEndNearRidge.flatMap(a=>corners(footprint(a)).map(p=>p.x)))).toBeCloseTo(-.5,4);
 expect(Math.min(...rightEndNearRidge.flatMap(a=>corners(footprint(a)).map(p=>p.x)))).toBeCloseTo(.5,4);
 const leftMidNearRidge=centered.arrays.filter(a=>a.x<0&&a.x>-6&&Math.abs(a.z)<30);
 const rightMidNearRidge=centered.arrays.filter(a=>a.x>0&&a.x<6&&Math.abs(a.z)<30);
 expect(leftMidNearRidge.length).toBeGreaterThan(0);
 expect(leftMidNearRidge.length).toBe(rightMidNearRidge.length);
 expect(leftMidNearRidge.every(a=>a.rows===1)).toBe(true);
 expect(rightMidNearRidge.every(a=>a.rows===1)).toBe(true);
});

it('maximizes flat roof capacity across parapet shadows and preserves count when centered',()=>{
 const flat={width:53.80821486895684,depth:26.206140419013536};
 const mod={kind:'standard' as const,width:1.134,length:2.382,power:660,gap:.02};
 const opts:LayoutOptions={
  portrait:true,tableRows:1,maxColumns:18,tilt:20,gap:1,edge:.5,spacingMode:'solar',rowGap:0,
  direction:0,azimuth:180,shadowLatitude:39.9075,wallHeight:1.2,module:mod,
 };
 const edged=autoLayout(flat,[],{...opts,alignment:'edge'});
 const centered=autoLayout(flat,[],{...opts,alignment:'center'});
 expect(edged.count).toBe(205);
 expect(centered.count).toBe(edged.count);
});

