import {autoLayout,type LayoutOptions} from './auto-layout';
import {createPanelOcclusion,type ShadowCaster} from './panel-occlusion';
import {effectiveObstacles,geographicYaw,toLocal,toWorld,type RoofDesign} from './roof-project';
import {ventilatorBodies,ventilatorTopArrays} from './roof-ventilator';
import {arrayFromFrame,frameSitePlacement,makeRidgeFrame,rectToFrame} from './ridge-frame';
import {roofCanopyModule,roofCanopyName,roofCanopyProblem,roofCanopyRect,roofCanopyShadows} from './roof-canopy';
import {MAX_PROJECT_PANELS} from './project-limits';
import {parapets} from './shadow-zones';
import {layoutShadowRays} from './shadow-check';
import {solarCanopyLayout} from './solar-canopy';
import {corners,type Obstacle} from './domain';
import {polygonContains} from './polygon';
import {tx} from './i18n';

export function layoutRoof(roof:RoofDesign,options:LayoutOptions,neighbors:readonly ShadowCaster[]){
 const zones=roof.canopyZones;
 const vents=roof.ventilators??[];
 // A ridge ventilator cuts the slope in two; laying from the eaves toward the ridge
 // keeps the leftover row by the ridge instead of wasting a row beside the ventilator.
 const slopeOptions:LayoutOptions=vents.length?{...options,slopeFromEave:true}:options;
 const topPanels=vents.flatMap(v=>ventilatorTopArrays(v,options.pitch,roof.roof,options.module??roof.moduleSpec));
 const withTops=<T extends {arrays:import('./domain').PVArray[];count:number}>(result:T)=>
  vents.length?{...result,arrays:[...result.arrays,...topPanels],count:result.count+topPanels.reduce((n,a)=>n+a.rows*a.columns,0)}:result;
 if(!zones?.length){
  const frame=makeRidgeFrame(roof.roof,options.pitch??{kind:'single',axis:'z',high:-1,percent:0,eave:3.5});
  if(!frame.active)return withTops(autoLayout(roof.roof,effectiveObstacles(roof),slopeOptions,neighbors));
  // Work in the ridge frame where the custom ridge is axis-aligned; map outputs back.
  const placed=frameSitePlacement({x:roof.x,z:roof.z},options.roofYaw??0,frame);
  const result=autoLayout(frame.roof,effectiveObstacles(roof).map(o=>rectToFrame(o,frame)),{
   ...slopeOptions,pitch:frame.pitch,roofYaw:placed.yaw,
  },neighbors);
  return withTops({...result,arrays:result.arrays.map(a=>arrayFromFrame(a,frame))});
 }
 const limit=options.limit??MAX_PROJECT_PANELS;
 const rays=layoutShadowRays(options),roofYaw=geographicYaw(roof);
 const hostOutline=corners({...roof.roof,x:0,z:0,yaw:0});
 const hostParapets=parapets(roof.roof,roof.wallHeight);
 const fields=zones.map((zone,index)=>{
  const problem=roofCanopyProblem(roof,zone);
  if(problem)throw new Error(`${roofCanopyName(index)} · ${problem}`);
  const name=roofCanopyName(index),rect=roofCanopyRect(zone);
  const outline={width:rect.width,depth:rect.depth,outline:rect.outline};
  const bearingOutline=polygonContains(hostOutline,zone.outline)?undefined:hostOutline.map(p=>toLocal(p,rect));
  const inCanopyCoordinates=(o:Obstacle)=>({...o,...toLocal(o,rect),yaw:o.yaw-rect.yaw});
  const objects=roof.obstacles.map(inCanopyCoordinates);
  const walls=hostParapets.map(inCanopyCoordinates);
  const run=(remaining:number,other:readonly ShadowCaster[]=[])=>{
   const casters=[...neighbors,...other].map(caster=>({...caster,vertices:caster.vertices.map(p=>({...p,...toLocal(p,rect)}))}));
   const occlusion=createPanelOcclusion(outline,[...objects,...walls],0,roofYaw+rect.yaw,rays,casters);
   try{
    const result=solarCanopyLayout(outline,objects,{carport:zone.settings,module:roofCanopyModule(roof,zone),edge:zone.edge,
     roofYaw:roofYaw+rect.yaw,baseHeight:0,bearingOutline,parapetWalls:walls,limit:remaining,neighborBlocked:occlusion.blocked});
    return {...result,arrays:result.arrays.map(a=>({...a,...toWorld(a,rect),id:`zone-${zone.id}-${a.id}`,canopyZoneId:zone.id,
     azimuth:a.azimuth-rect.yaw*180/Math.PI,name:`${name} · ${a.name}`}))};
   }catch(error){throw new Error(`${name} · ${(error as Error).message}`);}
  };
  const reserved:Obstacle={...rect,id:`zone-${zone.id}`,name,height:0,kind:'keepout'};
  return {zone,run,reserved};
 });
 const candidateShadows=fields.length>1?roofCanopyShadows(fields.flatMap(f=>f.run(limit).arrays)):[];
 let remaining=limit;
 const canopies=fields.map(f=>{
  const result=f.run(remaining,candidateShadows.filter(c=>c.canopyZoneId!==f.zone.id));
  remaining-=result.count;
  return result;
 });
 const raised=canopies.flatMap(result=>result.arrays);
 const standard=autoLayout(roof.roof,[...effectiveObstacles(roof),...fields.map(f=>f.reserved)],{...slopeOptions,roofYaw,limit:remaining},[...neighbors,...roofCanopyShadows(raised)]);
 const merged={...standard,arrays:[...raised,...standard.arrays],count:limit-remaining+standard.count,
  capped:standard.capped||canopies.some(result=>result.capped)};
 return withTops(merged);
}
