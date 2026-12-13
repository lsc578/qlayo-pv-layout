import {corners,type Point} from './domain';
import type {Footprint} from './polygon';
import {spanRidge,type RoofPitch} from './pitched-roof';

/**
 * Maps a user-defined ridge line (two roof-local points) onto the canonical
 * axis-aligned gable model the rest of the geometry already understands.
 *
 * In the transformed frame the ridge is horizontal (along X') at Z'=0-offset,
 * so every existing function (height field, gradients, layout, 3D shell,
 * shadows) works unchanged with `axis:'z'` and a single centred span carrying
 * `ridgeAt`. Arrays/rects produced in the frame are mapped back with the
 * `*FromFrame` helpers before storage or world rendering.
 *
 * Without a ridge line every helper is the identity, so default behaviour is
 * byte-for-byte unchanged.
 */
export type RidgeFrame={
  active:boolean;
  /** rotation from original frame to ridge frame (radians) */
  angle:number;
  cos:number; sin:number;
  /** roof-local point that becomes (0,0) in the ridge frame */
  origin:Point;
  /** footprint expressed in the ridge frame (outline recentred on its bbox) */
  roof:Footprint;
  /** pitch to use while working in the ridge frame */
  pitch:RoofPitch;
};

export function makeRidgeFrame(roof:Footprint,pitch:RoofPitch):RidgeFrame{
 const ridge=pitch.ridge;
 const identity:RidgeFrame={active:false,angle:0,cos:1,sin:0,origin:{x:0,z:0},roof,pitch};
 if(pitch.kind!=='gable'||!ridge)return identity;
 const {a,b}=ridge,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
 if(len<.5)return identity;
 // Unit vector along the ridge; its perpendicular is the down-slope axis Z'.
 const ux=dx/len,uz=dz/len,angle=Math.atan2(uz,ux),cos=ux,sin=uz;
 const pivot={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
 // Rotate footprint points about the ridge midpoint into the ridge frame.
 const poly=roof.outline&&roof.outline.length>=3?roof.outline:corners({x:0,z:0,yaw:0,...roof});
 const rp=poly.map(p=>{const x=p.x-pivot.x,z=p.z-pivot.z;return {x:x*cos+z*sin,z:-x*sin+z*cos};});
 const xs=rp.map(p=>p.x),zs=rp.map(p=>p.z);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
 const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
 // Frame origin in roof-local coords: pivot + R(+angle)·(cx,cz).
 const origin={x:pivot.x+cx*cos-cz*sin,z:pivot.z+cx*sin+cz*cos};
 const ridgeRoof:Footprint={width:maxX-minX,depth:maxZ-minZ,outline:rp.map(p=>({x:p.x-cx,z:p.z-cz}))};
 // A custom ridge defines one slope on each side. Map it to a single canonical span spanning the
 // full frame depth; the ridge midpoint lands at (-cx,-cz) => ridgeAt=-cz on that span.
 const percent=pitch.spans?.[0]?.percent??pitch.percent;
 const ridgeAt=-cz;
 const canonicalSpans=[{start:-ridgeRoof.depth/2,end:ridgeRoof.depth/2,percent,ridgeAt}];
 const {ridge:_drop,...rest}=pitch;
 const ridgePitch:RoofPitch={...rest,kind:'gable',axis:'z',spans:canonicalSpans};
 return {active:true,angle,cos,sin,origin,roof:ridgeRoof,pitch:ridgePitch};
}

/** original roof-local point -> ridge frame */
export function toFrame(p:Point,f:RidgeFrame):Point{
 if(!f.active)return p;
 const x=p.x-f.origin.x,z=p.z-f.origin.z;
 return {x:x*f.cos+z*f.sin,z:-x*f.sin+z*f.cos};
}
/** ridge frame point -> original roof-local point */
export function fromFrame(p:Point,f:RidgeFrame):Point{
 if(!f.active)return p;
 return {x:f.origin.x+p.x*f.cos-p.z*f.sin,z:f.origin.z+p.x*f.sin+p.z*f.cos};
}
/** original roof-local vector -> ridge frame (no translation) */
export function vecToFrame(v:Point,f:RidgeFrame):Point{
 if(!f.active)return v;
 return {x:v.x*f.cos+v.z*f.sin,z:-v.x*f.sin+v.z*f.cos};
}
/** ridge frame vector -> original roof-local (no translation) */
export function vecFromFrame(v:Point,f:RidgeFrame):Point{
 if(!f.active)return v;
 return {x:v.x*f.cos-v.z*f.sin,z:v.x*f.sin+v.z*f.cos};
}

type FrameArray={x:number;z:number;azimuth:number;surface?:{sx:number;sz:number;height:number}};
/** array created in the ridge frame -> original roof frame */
export function arrayFromFrame<T extends FrameArray>(a:T,f:RidgeFrame):T{
 if(!f.active)return a;
 const pos=fromFrame(a,f);
 // Three.js rotates arrays around +Y by (180 - azimuth); a point in the ridge
 // frame must be rotated by +f.angle when mapped back, so the azimuth must be
 // increased by the same amount. Subtracting it mirrors the layout instead of
 // aligning it with the custom ridge.
 const azimuth=((a.azimuth+f.angle*180/Math.PI)%360+360)%360;
 const surface=a.surface?(()=>{const v=vecFromFrame({x:a.surface!.sx,z:a.surface!.sz},f);return {...a.surface,sx:v.x,sz:v.z};})():undefined;
 return {...a,...pos,azimuth,...(surface?{surface}:{})};
}
/** original roof frame array -> ridge frame */
export function arrayToFrame<T extends FrameArray>(a:T,f:RidgeFrame):T{
 if(!f.active)return a;
 const pos=toFrame(a,f);
 const azimuth=((a.azimuth-f.angle*180/Math.PI)%360+360)%360;
 const surface=a.surface?(()=>{const v=vecToFrame({x:a.surface!.sx,z:a.surface!.sz},f);return {...a.surface,sx:v.x,sz:v.z};})():undefined;
 return {...a,...pos,azimuth,...(surface?{surface}:{})};
}
type FrameRect={x:number;z:number;yaw:number};
export function rectToFrame<T extends FrameRect>(o:T,f:RidgeFrame):T{
 if(!f.active)return o;
 return {...o,...toFrame(o,f),yaw:o.yaw+f.angle};
}
export function rectFromFrame<T extends FrameRect>(o:T,f:RidgeFrame):T{
 if(!f.active)return o;
 return {...o,...fromFrame(o,f),yaw:o.yaw-f.angle};
}

/** Site placement in world space for a custom-ridge region: absorb the frame transform into pos + yaw. */
export function frameSitePlacement(pos:Point,yaw:number,f:RidgeFrame):{x:number;z:number;yaw:number}{
 if(!f.active)return {x:pos.x,z:pos.z,yaw};
 // world = pos + R(yaw)·(origin + R(-angle)·framePoint) = (pos + R(yaw)·origin) + R(yaw-angle)·framePoint
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return {x:pos.x+f.origin.x*c+f.origin.z*s,z:pos.z-f.origin.x*s+f.origin.z*c,yaw:yaw-f.angle};
}
