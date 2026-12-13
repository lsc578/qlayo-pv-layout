import {describe,expect,it} from 'vitest';
import {horizonCalibrationAngle} from './image-editor';
import {unrotatePoint} from './calibration-workspace';

const deg=Math.PI/180;

/** Rotate a point in the view frame by +deg around a centre (forward of unrotatePoint). */
function rotatePoint(p:{x:number;y:number},center:{x:number;y:number},d:number){
 const r=d*deg,c=Math.cos(r),s=Math.sin(r),dx=p.x-center.x,dy=p.y-center.y;
 return {x:center.x+dx*c-dy*s,y:center.y+dx*s+dy*c};
}

describe('building straighten calibration',()=>{
 it('turns a tilted roof edge horizontal regardless of click order',()=>{
  const a={x:0,z:0},b={x:Math.cos(-12*deg)*100,z:Math.sin(-12*deg)*100};
  // A wall 12° below horizontal must be rotated by +12° to become level.
  expect(horizonCalibrationAngle(a,b,0)).toBeCloseTo(12,2);
  expect(horizonCalibrationAngle(b,a,0)).toBeCloseTo(12,2);
  // Applying the angle to both ends makes their z equal (horizontal on screen).
  const angle=horizonCalibrationAngle(a,b,0);
  const rb=rotatePoint({x:b.x,y:b.z},{x:0,y:0},angle);
  expect(rb.y).toBeCloseTo(0,6);
 });

 it('never flips a near-horizontal edge by 180 degrees',()=>{
  const a={x:0,z:0},b={x:Math.cos(178*deg)*100,z:Math.sin(178*deg)*100};
  expect(Math.abs(horizonCalibrationAngle(a,b,0))).toBeLessThanOrEqual(2);
 });

 it('unrotatePoint is the exact inverse of the view rotation',()=>{
  const center={x:320,y:240},angle=17.5;
  for(const original of [{x:100,y:60},{x:520,y:400},{x:320,y:240}]){
   const shown=rotatePoint(original,center,angle);
   const back=unrotatePoint(shown,center,angle);
   expect(back.x).toBeCloseTo(original.x,6);
   expect(back.y).toBeCloseTo(original.y,6);
  }
 });

 it('keeps a scale measurement invariant after straightening',()=>{
  // Two ends of a known 20 m edge, then the view is straightened by 9°.
  const p={x:120,y:90},q={x:120+200*Math.cos(9*deg),y:90+200*Math.sin(9*deg)};
  const center={x:320,y:240},angle=horizonCalibrationAngle({x:p.x,z:p.y},{x:q.x,z:q.y},0);
  const shownP=rotatePoint(p,center,angle),shownQ=rotatePoint(q,center,angle);
  const backP=unrotatePoint(shownP,center,angle),backQ=unrotatePoint(shownQ,center,angle);
  const before=Math.hypot(q.x-p.x,q.y-p.y),after=Math.hypot(backQ.x-backP.x,backQ.y-backP.y);
  expect(after).toBeCloseTo(before,6);
 });
});
