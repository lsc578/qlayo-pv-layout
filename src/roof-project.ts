import {newId} from './ids';
import {slopedObstacleHeights} from './building-top';
import { defaultCarport, type CarportOptions } from './carport';
import {roofHeight, type RoofPitch} from './pitched-roof';
import {frameSitePlacement,makeRidgeFrame} from './ridge-frame';
import {ventilatorAxes, ventilatorBodies, ventilatorRidgeHeight, ventilatorSlope, type RoofVentilator} from './roof-ventilator';
import { useState, type SetStateAction } from 'react';
import { defaultModule, roof as defaultRoof, type ModuleSpec, type PVArray, type Obstacle, type Point, type Rect, corners } from './domain';
import type { LayoutOptions } from './auto-layout';
import type {RoofCanopy} from './roof-canopy';
import {standardModuleId} from './module-library';
import {tx} from './i18n';
export type RoofDesign = {
  northAngle?:number;
  shadingOnly?:boolean;
  edgeOverride?:number; ridgeEdgeOverride?:number;
  slopeEdgeOverride?:number; ridgeDirectionEdgeOverride?:number;
  carport?:CarportOptions;
  canopyZones?:RoofCanopy[];
  pitch?:RoofPitch; flatHeight?:number;
  id:string; name:string; x:number; z:number; yaw:number;
  roof:import("./polygon").Footprint; moduleId?:string; useProjectDefaultModule?:boolean; moduleSpec:ModuleSpec; layoutOptions:LayoutOptions;
  wallHeight:number; obstacles:Obstacle[]; arrays:PVArray[];
  /** Roof ventilators (气楼) sitting astride the gable ridges. */
  ventilators?:RoofVentilator[];
  layoutSignature:string; layoutMessage:string; previous:PVArray[]|null;
};
export const newRoof = (name=tx('屋面 1')):RoofDesign => ({id:newId(),name,x:0,z:0,yaw:0,roof:{...defaultRoof},moduleId:standardModuleId,moduleSpec:{...defaultModule},layoutOptions:{portrait:true,tilt:20,edge:.5,gap:1,maxColumns:18,tableRows:1,spacingMode:'solar',rowGap:0},flatHeight:20,wallHeight:1.2,obstacles:[],arrays:[],layoutSignature:'',layoutMessage:'',previous:null});
// New geometry starts empty; only editable design preferences are inherited.
export function roofFromPrevious(previous:RoofDesign,name:string):RoofDesign {
 return {...newRoof(name),northAngle:previous.northAngle,moduleId:previous.moduleId,moduleSpec:{...previous.moduleSpec},layoutOptions:{...structuredClone(previous.layoutOptions),roofEdge:undefined,layoutArea:undefined,layoutAreas:undefined,layoutAreaEnabled:undefined},pitch:previous.pitch?{...previous.pitch,spans:undefined}:undefined,flatHeight:previous.flatHeight,wallHeight:previous.wallHeight};
}
export function carportFromPrevious(previous:RoofDesign,name:string):RoofDesign {
 return {...roofFromPrevious(previous,name),pitch:undefined,carport:{...(previous.carport&&!previous.carport.canopy?previous.carport:defaultCarport)},wallHeight:0,moduleId:previous.moduleSpec.kind==='lightweight'?undefined:previous.moduleId,moduleSpec:{...(previous.moduleSpec.kind==='lightweight'?defaultModule:previous.moduleSpec),kind:'standard'}};
}
export const roofRect = (r:RoofDesign):Rect => ({x:r.x,z:r.z,yaw:r.yaw,...r.roof});
/** All solid obstacles on a roof: user obstacles plus ventilator bodies. Ventilators
 * cast shadows and reserve their footprint exactly like a solid annex would. */
export const effectiveObstacles = (r:RoofDesign):Obstacle[] =>
  r.ventilators?.length ? [...r.obstacles, ...ventilatorBodies(r.ventilators)] : r.obstacles;
export function toWorld(p:Point,r:Pick<RoofDesign,'x'|'z'|'yaw'>):Point {const c=Math.cos(r.yaw),s=Math.sin(r.yaw);return {x:r.x+p.x*c+p.z*s,z:r.z-p.x*s+p.z*c};}
export function toLocal(p:Point,r:Pick<RoofDesign,'x'|'z'|'yaw'>):Point {const c=Math.cos(r.yaw),s=Math.sin(r.yaw),x=p.x-r.x,z=p.z-r.z;return {x:x*c-z*s,z:x*s+z*c};}
export function worldArray(a:PVArray,r:RoofDesign):PVArray {
 const roofHeight=(r.flatHeight??3.5)-3.5;
 const world={...a,...toWorld(a,r),id:`${r.id}/${a.id}`,hostObstacleId:a.hostObstacleId?`${r.id}/${a.hostObstacleId}`:undefined,azimuth:a.azimuth-r.yaw*180/Math.PI};
 if(a.canopyZoneId&&world.surface){
  world.surface={...world.surface,height:world.surface.height+roofHeight};
  if(world.canopyPlan)world.canopyPlan={...world.canopyPlan,baseHeight:(world.canopyPlan.baseHeight??0)+roofHeight};
 }else if(!r.pitch&&!r.carport)world.elevation=(a.elevation??0)+roofHeight;
 return world;
}
export function worldObstacle(o:Obstacle,r:RoofDesign):Obstacle {
 const vertical=r.pitch&&!r.carport?slopedObstacleHeights(r.roof,r.pitch,o):{baseHeight:r.carport?-3.5:(r.flatHeight??3.5)-3.5,height:o.height};
 return {...o,...vertical,...toWorld(o,r),id:`${r.id}/${o.id}`,yaw:o.yaw+r.yaw};
}
/** Panels, obstacles and roofs in world space for the render window's 3D scenes. Carports keep `carport`, so they are drawn as carports, not as buildings. */
/** 3D site geometry for a region. A custom ridge is materialised into its canonical frame so the pitched shell and ridge crease line up with the (already correctly placed) world arrays. */
export function siteGeometry(r:RoofDesign){
 const base=roofRect(r);
 const pitch=r.pitch;
 if(!pitch||pitch.kind!=='gable'||!pitch.ridge)return {rect:base,pitch};
 const frame=makeRidgeFrame(r.roof,pitch);
 if(!frame.active)return {rect:base,pitch};
 const placed=frameSitePlacement({x:r.x,z:r.z},r.yaw,frame);
 return {rect:{...frame.roof,x:placed.x,z:placed.z,yaw:placed.yaw},pitch:frame.pitch};
}
/** Ventilator top panels are materialised into `r.arrays` by layoutRoof(), so scene
 * data must consume that single source instead of deriving a second copy. */
export const sceneData=(roofs:RoofDesign[])=>({arrays:roofs.flatMap(r=>r.arrays.map(a=>worldArray(a,r))),obstacles:roofs.flatMap(r=>effectiveObstacles(r).map(o=>worldObstacle(o,r))),vents:roofs.flatMap(r=>(r.ventilators??[]).map(v=>({vent:v,roof:r}))),sites:roofs.map(r=>{const {rect,pitch}=siteGeometry(r);return {...rect,id:r.id,name:r.name,wallHeight:r.wallHeight,pitch,carport:r.carport,flatHeight:r.flatHeight,shadingOnly:r.shadingOnly};})});
/** Ventilator geometry transformed into world space for the 3D scene. */
export function worldVentilator(v:RoofVentilator,r:RoofDesign){
 const a=toWorld(v.a,r),b=toWorld(v.b,r);
 const {nx,nz}=ventilatorAxes(v);
 const c=Math.cos(r.yaw),s=Math.sin(r.yaw);
 // Roof-local left normal rotated into world.
 const wnx=nx*c+nz*s,wnz=-nx*s+nz*c;
 const slope=ventilatorSlope(v,r.pitch,r.roof)/100;
 const flatLift=r.flatHeight!==undefined&&!r.pitch?r.flatHeight-3.5:0;
 const ridge=ventilatorRidgeHeight(v,r.pitch,r.roof)+flatLift;
 const baseAt=(p:Point)=>(r.pitch?roofHeight(r.roof,r.pitch,p.x,p.z):0)+flatLift;
 const offset=(p:Point,n:number):Point=>({x:p.x+nx*n,z:p.z+nz*n});
 const aL=offset(v.a,v.widthLeft),bL=offset(v.b,v.widthLeft);
 const aR=offset(v.a,-v.widthRight),bR=offset(v.b,-v.widthRight);
 const wp=(p:Point,y:number):[number,number,number]=>{const w=toWorld(p,r);return [w.x,y,w.z];};
 const dropL=slope*v.widthLeft,dropR=slope*v.widthRight;
 return {
  id:v.id,name:v.name,a,b,nx:wnx,nz:wnz,widthLeft:v.widthLeft,widthRight:v.widthRight,height:v.height,
  topHeight:ridge,slope:slope*100,
  topA:wp(v.a,ridge),topB:wp(v.b,ridge),
  eaveAL:wp(aL,ridge-dropL),eaveBL:wp(bL,ridge-dropL),
  eaveAR:wp(aR,ridge-dropR),eaveBR:wp(bR,ridge-dropR),
  baseA:wp(v.a,baseAt(v.a)),baseB:wp(v.b,baseAt(v.b)),
  baseAL:wp(aL,baseAt(aL)),baseBL:wp(bL,baseAt(bL)),
  baseAR:wp(aR,baseAt(aR)),baseBR:wp(bR,baseAt(bR)),
 };
}
export function projectBounds(roofs:RoofDesign[]) {
 const points=roofs.flatMap(r=>[...corners(roofRect(r)),...r.canopyZones?.flatMap(zone=>zone.outline.map(p=>toWorld(p,r)))??[]]);
 if(!points.length)return {x:0,z:0,width:0,depth:0};
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
 return {x:(minX+maxX)/2,z:(minZ+maxZ)/2,width:maxX-minX,depth:maxZ-minZ};
}
export function totals(roofs:RoofDesign[]) {return roofs.reduce((s,r)=>{for(const a of r.arrays){s.count+=a.rows*a.columns;s.capacity+=a.rows*a.columns*(a.module??defaultModule).power/1000;}return s;},{count:0,capacity:0});}
export function useRoofProject(){
 const [roofs,setRoofs]=useState<RoofDesign[]>(()=>[newRoof()]);
 const [activeId,setActiveId]=useState('');
 const active=roofs.find(r=>r.id===activeId)??roofs[0];
 function field<K extends keyof RoofDesign>(key:K):(value:SetStateAction<RoofDesign[K]>)=>void{return value=>setRoofs(prev=>prev.map(r=>r.id===active.id?{...r,[key]:typeof value==='function'?(value as (p:RoofDesign[K])=>RoofDesign[K])(r[key]):value}:r));}
 return {roofs,setRoofs,active,setActiveId,roof:active.roof,setRoof:field('roof'),moduleSpec:active.moduleSpec,setModuleSpec:field('moduleSpec'),layoutOptions:active.layoutOptions,setLayoutOptions:field('layoutOptions'),wallHeight:active.wallHeight,setWallHeight:field('wallHeight'),obstacles:active.obstacles,setObstacles:field('obstacles'),arrays:active.arrays,setArrays:field('arrays'),layoutSignature:active.layoutSignature,setLayoutSignature:field('layoutSignature'),layoutMessage:active.layoutMessage,setLayoutMessage:field('layoutMessage'),previous:active.previous,setPrevious:field('previous')};
}

export const geographicYaw=(r:RoofDesign)=>r.yaw+(r.northAngle??0)*Math.PI/180;
