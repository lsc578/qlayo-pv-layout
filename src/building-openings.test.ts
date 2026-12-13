import {describe,expect,it} from 'vitest';
import {buildingOpenings,type BuildingOpening} from './building-openings';
import type {SceneSite} from './domain';
import type {RoofPitch} from './pitched-roof';

const gable:SceneSite={
  id:'roof-1',name:'厂房 1',x:0,z:0,yaw:0,width:40,depth:14,wallHeight:1,
  pitch:{kind:'gable',axis:'z',high:-1,percent:10,eave:8},
};

const near=(a:number,b:number,tol=0.4)=>Math.abs(a-b)<=tol;

describe('3D 厂房门窗',()=>{
 it('沿外墙生成确定性的窗户与厂房门',()=>{
  const a=buildingOpenings(gable,0),b=buildingOpenings(gable,0);
  expect(a.length).toBeGreaterThan(6);
  expect(a).toEqual(b);
  expect(a.some(item=>item.kind==='door')).toBe(true);
  expect(a.some(item=>item.kind==='window')).toBe(true);
 });

 it('门窗位于地面与檐口之间且尺寸有效',()=>{
  const top=4.5+7*.1+.025+1;
  for(const item of buildingOpenings(gable,0)){
   const [x,y,z]=item.position,[w,h]=item.size;
   expect([x,y,z,w,h].every(Number.isFinite)).toBe(true);
   expect(w).toBeGreaterThan(0.7);
   expect(h).toBeGreaterThan(0.4);
   expect(y-h/2).toBeGreaterThanOrEqual(-3.51);
   expect(y+h/2).toBeLessThan(top);
  }
 });

 it('长墙按长度居中布门：80m 厂房的门位于约 20m 与 60m 处',()=>{
  const hall:SceneSite={...gable,id:'hall',width:80,depth:16,pitch:{...gable.pitch!}};
  const doors=buildingOpenings(hall,0).filter(o=>o.kind==='door'&&Math.abs(o.position[2])>7.5);
  const xs=doors.map(d=>d.position[0]);
  // Two long walls (z≈±8), each with doors near x=-20 and x=20 (i.e. 20 m / 60 m along an 80 m wall).
  expect(xs.some(x=>near(x,-20))).toBe(true);
  expect(xs.some(x=>near(x,20))).toBe(true);
  expect(doors.length).toBeGreaterThanOrEqual(4);
 });

 it('每条屋脊两端下方的山墙都有门，多跨时每跨一个',()=>{
  const pitch:RoofPitch={kind:'gable',axis:'z',high:-1,percent:10,eave:8,spans:[
   {start:-20,end:0,percent:10},{start:0,end:20,percent:10},
  ]};
  const hall:SceneSite={...gable,id:'multi',width:40,depth:40,pitch};
  // Gable-end walls are x≈±20 (perpendicular to the x-running ridge).
  const gableDoors=buildingOpenings(hall,0).filter(o=>o.kind==='door'&&Math.abs(o.position[0])>19.5);
  const left=gableDoors.filter(d=>d.position[0]<0);
  const right=gableDoors.filter(d=>d.position[0]>0);
  expect(left.length).toBe(2);
  expect(right.length).toBe(2);
  // Centred on each span ridge (z=-10 and z=10).
  expect(left.some(d=>near(d.position[2],-10))).toBe(true);
  expect(left.some(d=>near(d.position[2],10))).toBe(true);
 });

 it('高窗为整条通长带窗，而非每跨一个小窗',()=>{
  const items=buildingOpenings(gable,0);
  const bands=items.filter(o=>o.kind==='highwindow');
  // One continuous band per wall (4 walls), and each spans most of its wall.
  expect(bands.length).toBe(4);
  expect(bands.every(o=>o.size[0]>10)).toBe(true);
  expect(bands.some(o=>near(o.size[0],38.4,0.2))).toBe(true);
  const lowerSmall:BuildingOpening[]=items.filter(o=>o.kind==='window'&&o.size[0]<4);
  expect(lowerSmall.length).toBeGreaterThan(0);
 });

 it('车棚和纯遮挡建筑不生成门窗',()=>{
  expect(buildingOpenings({...gable,carport:{clearance:2.5,double:false,percent:6}},0)).toEqual([]);
  expect(buildingOpenings({...gable,shadingOnly:true},0)).toEqual([]);
 });

 it('下排小窗不压在任何门上',()=>{
  const hall:SceneSite={...gable,id:'hall',width:80,depth:16,pitch:{...gable.pitch!}};
  const items=buildingOpenings(hall,0);
  const doors=items.filter(o=>o.kind==='door');
  const windows=items.filter(o=>o.kind==='window');
  for(const win of windows){
   for(const door of doors){
    // Same wall (same rotation): compare along-wall distance via world x/z.
    if(door.rotation!==win.rotation)continue;
    const dx=win.position[0]-door.position[0],dz=win.position[2]-door.position[2];
    const along=Math.abs(Math.cos(door.rotation)*dx+Math.sin(door.rotation)*dz);
    expect(along).toBeGreaterThanOrEqual((door.size[0]+win.size[0])/2);
   }
  }
 });

 it('L 形多段墙：门不越出墙端、相邻墙段的门不重叠',()=>{
  // Concave L outline (metres), two wings meeting at a short notch segment.
  const outline=[
   {x:-30,z:-10},{x:10,z:-10},{x:10,z:-6},{x:30,z:-6},
   {x:30,z:10},{x:-10,z:10},{x:-10,z:6},{x:-30,z:6},
  ];
  const hall:SceneSite={...gable,id:'L',width:60,depth:20,outline,pitch:{...gable.pitch!}};
  const doors=buildingOpenings(hall,0).filter(o=>o.kind==='door');
  expect(doors.length).toBeGreaterThan(0);
  for(let i=0;i<doors.length;i++)for(let j=i+1;j<doors.length;j++){
   const a=doors[i],b=doors[j];
   const d=Math.hypot(a.position[0]-b.position[0],a.position[2]-b.position[2]);
   expect(d).toBeGreaterThanOrEqual((a.size[0]+b.size[0])/2);
  }
 });
});
