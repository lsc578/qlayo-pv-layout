import {describe,expect,it} from 'vitest';
import {arrayFromFrame,arrayToFrame,frameSitePlacement,fromFrame,makeRidgeFrame,rectFromFrame,rectToFrame,toFrame,vecFromFrame,vecToFrame} from './ridge-frame';
import type {RoofPitch} from './pitched-roof';
import type {Footprint} from './polygon';

const roof:Footprint={width:40,depth:30};
const ridgePitch=(a={x:-14,z:-6},b={x:14,z:6}):RoofPitch=>({kind:'gable',axis:'z',high:-1,percent:10,eave:8,ridge:{a,b}});
const close=(a:number,b:number,e=1e-6)=>expect(Math.abs(a-b)).toBeLessThan(e);

describe('自定义屋脊坐标框架',()=>{
 it('无自定义屋脊时为恒等变换',()=>{
  const p:RoofPitch={kind:'gable',axis:'z',high:-1,percent:10,eave:8};
  const f=makeRidgeFrame(roof,p);
  expect(f.active).toBe(false);
  close(toFrame({x:3,z:-7},f).x,3);
  close(fromFrame({x:3,z:-7},f).z,-7);
 });

 it('点与向量往返精确互逆',()=>{
  const f=makeRidgeFrame(roof,ridgePitch());
  expect(f.active).toBe(true);
  for(const p of [{x:0,z:0},{x:12,z:-9},{x:-18,z:11},{x:7.3,z:2.1}]){
   const q=fromFrame(toFrame(p,f),f);
   close(q.x,p.x);close(q.z,p.z);
  }
  for(const v of [{x:0.6,z:-0.8},{x:-3,z:4}]){
   const w=vecFromFrame(vecToFrame(v,f),f);
   close(w.x,v.x);close(w.z,v.z);
  }
 });

 it('自定义屋脊在框架内水平（两端 Z 相等）',()=>{
  const a={x:-14,z:-6},b={x:14,z:6};
  const f=makeRidgeFrame(roof,ridgePitch(a,b));
  const ra=toFrame(a,f),rb=toFrame(b,f);
  close(ra.z,rb.z);
  expect(Math.abs(ra.x-rb.x)).toBeGreaterThan(1);
  close(f.pitch.spans![0].ridgeAt!,ra.z);
 });

 it('框架内脊高与下坡方向自洽',()=>{
  // points equally offset from the ridge on its two sides have equal height
  const f=makeRidgeFrame(roof,ridgePitch());
  const a={x:-14,z:-6},b={x:14,z:6},dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  const nx=-dz/len,nz=dx/len,mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
  const p1={x:mid.x+nx*3,z:mid.z+nz*3};
  const p2={x:mid.x-nx*3,z:mid.z-nz*3};
  close(Math.abs(toFrame(p1,f).z-f.pitch.spans![0].ridgeAt!),Math.abs(toFrame(p2,f).z-f.pitch.spans![0].ridgeAt!));
 });

 it('阵列与障碍往返互逆',()=>{
  const f=makeRidgeFrame(roof,ridgePitch());
  const array={x:5,z:-3,azimuth:135,surface:{sx:0.1,sz:-0.08,height:9},id:'a',rows:2,columns:3,tilt:0,portrait:true};
  const back=arrayFromFrame(arrayToFrame(array,f),f);
  close(back.x,array.x);close(back.z,array.z);close(back.azimuth,array.azimuth);
  close(back.surface!.sx,array.surface!.sx);close(back.surface!.sz,array.surface!.sz);
  const o={x:8,z:-4,yaw:0.2};
  const ob=rectFromFrame(rectToFrame(o,f),f);
  close(ob.x,o.x);close(ob.z,o.z);close(ob.yaw,o.yaw);
 });

 it('site 放置使框架内点的世界坐标与原坐标一致',()=>{
  const f=makeRidgeFrame(roof,ridgePitch());
  const pos={x:100,z:-50},yaw=0.35;
  const site=frameSitePlacement(pos,yaw,f);
  const p={x:11,z:-7};
  const worldViaFrame={x:site.x+f.origin.x*0+toFrame(p,f).x*Math.cos(site.yaw)-toFrame(p,f).z*Math.sin(site.yaw),
                      z:0};
  // Direct: world = pos + R(yaw)·p
  const direct={x:pos.x+p.x*Math.cos(yaw)+p.z*Math.sin(yaw),z:pos.z-p.x*Math.sin(yaw)+p.z*Math.cos(yaw)};
  // Via frame placement: site + R(site.yaw)·framePoint
  const fp=toFrame(p,f);
  const via={x:site.x+fp.x*Math.cos(site.yaw)+fp.z*Math.sin(site.yaw),z:site.z-fp.x*Math.sin(site.yaw)+fp.z*Math.cos(site.yaw)};
  close(via.x,direct.x);close(via.z,direct.z);
  expect(worldViaFrame.x).toBeGreaterThan(-Infinity);
 });
});
