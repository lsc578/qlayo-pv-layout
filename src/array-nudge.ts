import {arrayPitch,snapToArrayGrid} from './array-snap';
import {gableSpans,spanRidge,type RoofPitch} from './pitched-roof';
import {footprint,overlaps,type Obstacle,type PVArray} from './domain';
import type {Footprint} from './polygon';

export type NudgeDirection='up'|'down'|'left'|'right';

/**
 * Nudge an array by a small FREE step along its own axes: left/right follow the column (x) axis,
 * up/down follow the row (z) axis. The step is a fraction of a panel pitch, so movement is fine and
 * continuous rather than jumping whole seams. Pass `snap=true` to lock onto the seam grid instead.
 */
export const NUDGE_STEP=0.05;
export function nudgeArray(a:PVArray,dir:NudgeDirection,steps=1,snap=false):PVArray{
 const p=arrayPitch(a),c=Math.cos(p.yaw),s=Math.sin(p.yaw);
 const du=dir==='right'?steps:dir==='left'?-steps:0;
 const dv=dir==='down'?steps:dir==='up'?-steps:0;
 if(!du&&!dv)return a;
 const ux=du*NUDGE_STEP,vz=dv*NUDGE_STEP;
 const target={x:a.x+ux*c+vz*s,z:a.z-ux*s+vz*c};
 if(!snap)return {...a,x:target.x,z:target.z};
 const grid=snapToArrayGrid(target,{x:a.x,z:a.z},p);
 return {...a,x:grid.x,z:grid.z};
}

/** Offset an array in roof-local metres. Free by default; pass `snap=true` to align to the seam grid. */
export function offsetArray(a:PVArray,dx:number,dz:number,snap=false):PVArray{
 if(!Number.isFinite(dx)||!Number.isFinite(dz)||(!dx&&!dz))return a;
 const target={x:a.x+dx,z:a.z+dz};
 if(!snap)return {...a,x:target.x,z:target.z};
 const grid=snapToArrayGrid(target,{x:a.x,z:a.z},arrayPitch(a));
 return {...a,x:grid.x,z:grid.z};
}

/**
 * Slope index of an array: gable span * 2 + side (0 low / 1 high), flat roofs all 0.
 * Mirrors the side classification used by standardPitchedLayout (cellValid).
 */
export function arraySlopeIndex(a:PVArray,roof:Footprint,pitch?:RoofPitch):number{
 if(!pitch||pitch.kind!=='gable')return 0;
 const spans=gableSpans(roof,pitch),coord=pitch.axis==='x'?a.x:a.z;
 for(let i=0;i<spans.length;i++){
  const sp=spans[i];
  if(coord>=sp.start-1e-6&&coord<=sp.end+1e-6){
   const mid=spanRidge(sp);
   return i*2+(coord<mid?0:1);
  }
 }
 return 0;
}

/** All array ids sharing the slope of `anchorId`, so a refill preserves the whole slope. */
export function slopeArrayIds(arrays:readonly PVArray[],anchorId:string,roof:Footprint,pitch?:RoofPitch):Set<string>{
 const anchor=arrays.find(a=>a.id===anchorId);
 if(!anchor)return new Set();
 const slope=arraySlopeIndex(anchor,roof,pitch);
 return new Set(arrays.filter(a=>arraySlopeIndex(a,roof,pitch)===slope).map(a=>a.id));
}

/** Turn manually positioned arrays into zero-height keep-outs so layout fills only the gaps. */
export function fixedArrayObstacles(arrays:readonly PVArray[],label:(a:PVArray)=>string):Obstacle[]{
 return arrays.map(a=>{
  const f=footprint(a);
  return {id:`fixed-${a.id}`,name:label(a),x:f.x,z:f.z,width:f.width,depth:f.depth,yaw:f.yaw,kind:'keepout',height:0};
 });
}

/**
 * Merge a fresh full-roof layout with the manually positioned arrays:
 * arrays on other slopes stay untouched, the fixed array keeps its spot, and only
 * newly generated arrays on the fixed array's slope are added into the gaps.
 */
export function mergeSlopeRefill(current:readonly PVArray[],fresh:readonly PVArray[],fixedIds:ReadonlySet<string>,roof:Footprint,pitch?:RoofPitch):PVArray[]{
 const fixed=current.filter(a=>fixedIds.has(a.id));
 if(!fixed.length)return [...current];
 const slope=arraySlopeIndex(fixed[0],roof,pitch);
 const keep=current.filter(a=>!fixedIds.has(a.id)&&arraySlopeIndex(a,roof,pitch)!==slope);
 const footprints=fixed.map(footprint);
 const added=fresh.filter(a=>!fixedIds.has(a.id)&&arraySlopeIndex(a,roof,pitch)===slope&&!footprints.some(f=>overlaps(f,footprint(a))));
 return [...keep,...fixed,...added];
}
