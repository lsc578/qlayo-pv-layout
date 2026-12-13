import type {Point} from './domain';
import type {RidgeLine} from './pitched-roof';

/**
 * Roof-local ridge angle in degrees, measured from the roof's local +X axis.
 * 0° runs along the long side (the legacy/default ridge direction); 90° runs
 * across it. The result is normalised to [-90, 90] because a ridge line has no
 * direction — a→b and b→a describe the same ridge.
 */
export function ridgeAngleDeg(ridge:RidgeLine):number{
 const dx=ridge.b.x-ridge.a.x,dz=ridge.b.z-ridge.a.z;
 let deg=Math.atan2(dz,dx)*180/Math.PI;
 deg=((deg+90)%180+180)%180-90;
 return deg;
}

/**
 * Build a ridge line at the requested roof-local angle. The line passes
 * through `center` (defaults to the roof centre) and is long enough to span
 * the whole footprint at that angle, so the ridge always crosses the roof.
 */
export function ridgeFromAngle(deg:number,width:number,depth:number,center:Point={x:0,z:0}):RidgeLine{
 const rad=deg*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
 // Half-length of the diagonal: guarantees the segment covers the footprint for any angle.
 const half=Math.hypot(width,depth)/2+1;
 return {a:{x:center.x-c*half,z:center.z-s*half},b:{x:center.x+c*half,z:center.z+s*half}};
}

/** Keep an existing ridge midpoint and length, only rotate it to the new angle. */
export function rotateRidge(ridge:RidgeLine,deg:number):RidgeLine{
 const mid={x:(ridge.a.x+ridge.b.x)/2,z:(ridge.a.z+ridge.b.z)/2};
 const len=Math.hypot(ridge.b.x-ridge.a.x,ridge.b.z-ridge.a.z);
 const rad=deg*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),h=len/2;
 return {a:{x:mid.x-c*h,z:mid.z-s*h},b:{x:mid.x+c*h,z:mid.z+s*h}};
}
