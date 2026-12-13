import {describe,expect,it} from 'vitest';
import {ridgeAngleDeg,ridgeFromAngle,rotateRidge} from './ridge-angle';

describe('ridge angle helpers',()=>{
 it('0° runs along local X (long side), 90° along local Z',()=>{
  const flat=ridgeFromAngle(0,40,14);
  expect(ridgeAngleDeg(flat)).toBeCloseTo(0,6);
  expect(flat.a.z).toBeCloseTo(flat.b.z,6);
  const steep=ridgeFromAngle(90,40,14);
  expect(Math.abs(ridgeAngleDeg(steep))).toBeCloseTo(90,6);
  expect(steep.a.x).toBeCloseTo(steep.b.x,6);
 });

 it('angle is direction-independent (a→b and b→a give same angle)',()=>{
  const line=ridgeFromAngle(35,40,14);
  expect(ridgeAngleDeg({a:line.b,b:line.a})).toBeCloseTo(ridgeAngleDeg(line),6);
 });

 it('round-trips arbitrary angles including negatives (±90 are the same line)',()=>{
  for(const deg of [-75,-47.15,-12,0,3.93,26.6,45,78,90]){
   const expected=deg===90?-90:deg;
   expect(ridgeAngleDeg(ridgeFromAngle(deg,40,14))).toBeCloseTo(expected,6);
  }
 });

 it('generated ridge spans the whole roof footprint',()=>{
  const w=43,d=14.17;
  for(const deg of [0,30,45,90,-30]){
   const line=ridgeFromAngle(deg,w,d);
   const xs=[line.a.x,line.b.x],zs=[line.a.z,line.b.z];
   expect(Math.max(...xs)-Math.min(...xs)).toBeGreaterThanOrEqual(w*Math.abs(Math.cos(deg*Math.PI/180)));
   expect(Math.max(...zs)-Math.min(...zs)).toBeGreaterThanOrEqual(d*Math.abs(Math.sin(deg*Math.PI/180)));
  }
 });

 it('rotateRidge preserves midpoint and length',()=>{
  const line=ridgeFromAngle(0,40,14);
  const before={mid:{x:(line.a.x+line.b.x)/2,z:(line.a.z+line.b.z)/2},len:Math.hypot(line.b.x-line.a.x,line.b.z-line.a.z)};
  const rotated=rotateRidge(line,-47.15);
  expect(Math.abs(ridgeAngleDeg(rotated)+47.15)).toBeLessThan(1e-6);
  expect((rotated.a.x+rotated.b.x)/2).toBeCloseTo(before.mid.x,6);
  expect((rotated.a.z+rotated.b.z)/2).toBeCloseTo(before.mid.z,6);
  expect(Math.hypot(rotated.b.x-rotated.a.x,rotated.b.z-rotated.a.z)).toBeCloseTo(before.len,6);
 });

 it('matches the real project ridge: 3.93° local maps to -47.15° on screen',()=>{
  const real={a:{x:-20.83076658399257,z:-1.7681141983949864},b:{x:21.181985308048795,z:1.1202610269188025}};
  expect(ridgeAngleDeg(real)).toBeCloseTo(3.93,1);
  // With yaw == viewRotation == 51.08°, screen angle = local - yaw ≈ -47.15°
  const screen=ridgeAngleDeg(real)-51.08;
  expect(screen).toBeCloseTo(-47.15,1);
 });
});
