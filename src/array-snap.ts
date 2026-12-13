import {defaultModule,geometry,type PVArray,type Point} from './domain';

/** Panel-centre pitch in the array's own axes, plus the array's rotation in the roof's local frame. */
export type ArrayPitch={x:number;z:number;yaw:number};

/**
 * Centre-to-centre distance between neighbouring panels. This is the "module seam" grid the copy tool
 * snaps to: unlike a plain module width/gap calculation it also accounts for pitched rows, roof-following
 * arrays, flat-roof row spacing and the array's own azimuth.
 */
export function arrayPitch(a:PVArray):ArrayPitch{
 const g=geometry(a),m=a.module??defaultModule,cols=Math.max(1,Math.floor(a.columns));
 const panels=g.panels;
 let x=(a.portrait?m.width:m.length)+m.gap;
 let z=(a.portrait?m.length:m.width)+m.gap;
 if(panels.length>1&&cols>1&&panels[1].x>panels[0].x)x=panels[1].x-panels[0].x;
 if(panels.length>cols&&panels[cols].z>panels[0].z)z=panels[cols].z-panels[0].z;
 return {x:Math.max(.05,x),z:Math.max(.05,z),yaw:g.yaw};
}

/**
 * Snap a point (roof-local metres) to the nearest panel-grid crossing measured from `origin`.
 * The grid can be rotated with the array, so offsets are projected onto its two axes before rounding.
 */
export function snapToArrayGrid(point:Point,origin:Point,pitch:ArrayPitch):Point{
 const c=Math.cos(pitch.yaw),s=Math.sin(pitch.yaw);
 const dx=point.x-origin.x,dz=point.z-origin.z;
 // Array x axis: (cos yaw, -sin yaw); array z axis: (sin yaw, cos yaw).
 const u=dx*c-dz*s,v=dx*s+dz*c;
 const su=Math.round(u/pitch.x)*pitch.x,sv=Math.round(v/pitch.z)*pitch.z;
 return {x:origin.x+su*c+sv*s,z:origin.z-su*s+sv*c};
}

/** Find the array under a world point by its real footprint; used when the canvas hit test reports the roof edge first. */
export function findArrayAt(point:Point,arrays:readonly PVArray[],roof:{x:number;z:number;yaw:number},tolerance=.1):PVArray|undefined{
 const c=Math.cos(roof.yaw),s=Math.sin(roof.yaw),dx=point.x-roof.x,dz=point.z-roof.z;
 const local={x:dx*c-dz*s,z:dx*s+dz*c};
 for(let i=arrays.length-1;i>=0;i--){
  const a=arrays[i],g=geometry(a),ox=local.x-a.x,oz=local.z-a.z;
  const ac=Math.cos(g.yaw),as=Math.sin(g.yaw);
  const lx=ox*ac-oz*as,lz=ox*as+oz*ac;
  if(Math.abs(lx)<=g.width/2+tolerance&&Math.abs(lz)<=g.depth/2+tolerance)return a;
 }
 return undefined;
}
