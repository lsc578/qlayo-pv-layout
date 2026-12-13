import {describe,expect,it} from 'vitest';
import {bindPointer,liveCopyControl,liveSlopePickControl,type CopySnapControl} from './domain';

(globalThis as any).window={addEventListener:()=>{},removeEventListener:()=>{}};

function fakeCanvas(){
 const handlers:Record<string,((e:any)=>void)[]>={};
 const canvas:any={
  style:{},clientHeight:600,
  addEventListener:(type:string,fn:(e:any)=>void)=>{(handlers[type]??=[]).push(fn);},
  removeEventListener:()=>{},
  setPointerCapture:()=>{},releasePointerCapture:()=>{},hasPointerCapture:()=>false,
  getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),
  matches:()=>false,
  fire:(type:string,e:any)=>{for(const fn of handlers[type]??[])fn(e);},
 };
 return canvas;
}

describe('copy tool pointer routing',()=>{
 it('routes left click, move and right click to the copy control',()=>{
  const canvas=fakeCanvas(),calls:string[]=[];
  const cleanup=bindPointer(canvas,{
   point:(x,y)=>({x:x/10,z:y/10}),hit:()=> 'roof/array-1',position:()=>({x:0,z:0}),
   select:()=>{},move:()=>{},mode:()=> 'top',orbit:()=>{},pan:()=>{},zoom:()=>{},
   copy:{
    active:()=>true,
    pick:(p,id)=>calls.push('pick:'+(id??'')+':'+(p?.x??'')),
    move:p=>calls.push('move:'+(p?.x??'')),
    finish:()=>calls.push('finish'),cancel:()=>calls.push('cancel'),
   },
  });
  canvas.fire('pointerdown',{button:0,pointerId:1,clientX:100,clientY:200,shiftKey:false,preventDefault(){}});
  canvas.fire('pointermove',{pointerId:1,clientX:130,clientY:200,shiftKey:false});
  canvas.fire('contextmenu',{preventDefault(){}});
  expect(calls).toEqual(['pick:roof/array-1:10','move:13','finish']);
  cleanup();
 });
 it('fires moveEnd with the array id after a real drag, and passes raw pointer coords to move',()=>{
  const canvas=fakeCanvas(),moves:{x:number;z:number}[]=[],ended:string[]=[];
  const cleanup=bindPointer(canvas,{
   point:(x,y)=>({x:x/10,z:y/10}),hit:()=> 'roof/array-7',position:()=>({x:0,z:0}),
   select:()=>{},move:(id,x,z)=>moves.push({x,z}),moveEnd:id=>ended.push(id),
   mode:()=> 'top',orbit:()=>{},pan:()=>{},zoom:()=>{},
  });
  canvas.fire('pointerdown',{button:0,pointerId:1,clientX:100,clientY:200,shiftKey:false,preventDefault(){}});
  canvas.fire('pointermove',{pointerId:1,clientX:137,clientY:223,shiftKey:false});
  canvas.fire('pointerup',{pointerId:1,button:0,clientX:137,clientY:223});
  expect(moves.length).toBe(1);
  expect(moves[0].x).toBeCloseTo(3.7,6);
  expect(moves[0].z).toBeCloseTo(2.3,6);
  expect(ended).toEqual(['roof/array-7']);
  cleanup();
 });
 it('does not fire moveEnd for a click without dragging',()=>{
  const canvas=fakeCanvas(),ended:string[]=[];
  const cleanup=bindPointer(canvas,{
   point:(x,y)=>({x:x/10,z:y/10}),hit:()=> 'roof/array-7',position:()=>({x:0,z:0}),
   select:()=>{},move:()=>{},moveEnd:id=>ended.push(id),
   mode:()=> 'top',orbit:()=>{},pan:()=>{},zoom:()=>{},
  });
  canvas.fire('pointerdown',{button:0,pointerId:1,clientX:100,clientY:200,shiftKey:false,preventDefault(){}});
  canvas.fire('pointerup',{pointerId:1,button:0,clientX:100,clientY:200});
  expect(ended).toEqual([]);
  cleanup();
 });
 it('the live proxy sees a control that becomes active after the effect was registered',()=>{
  const calls:string[]=[];
  let current:CopySnapControl|undefined={active:()=>false,pick:()=>{},move:()=>{},finish:()=>{},cancel:()=>{}};
  const proxy=liveCopyControl(()=>current);
  expect(proxy.active()).toBe(false);
  current={active:()=>true,pick:()=>calls.push('pick'),move:()=>{},finish:()=>{},cancel:()=>{}};
  expect(proxy.active()).toBe(true);
  proxy.pick({x:1,z:2},'roof/array-1');
  expect(calls).toEqual(['pick']);
 });
 it('routes a slope-start click and right-click cancel, ahead of copy',()=>{
  const canvas=fakeCanvas(),calls:string[]=[];
  const cleanup=bindPointer(canvas,{
   point:(x,y)=>({x:x/10,z:y/10}),hit:()=>null,position:()=>({x:0,z:0}),
   select:()=>{},move:()=>{},mode:()=> 'top',orbit:()=>{},pan:()=>{},zoom:()=>{},
   copy:{active:()=>true,pick:()=>calls.push('copy-pick'),move:()=>{},finish:()=>{},cancel:()=>{}},
   slopePick:{active:()=>true,pick:p=>calls.push('slope-pick:'+(p?.z??'')),cancel:()=>calls.push('slope-cancel')},
  });
  canvas.fire('pointerdown',{button:0,pointerId:1,clientX:100,clientY:250,shiftKey:false,preventDefault(){}});
  canvas.fire('contextmenu',{preventDefault(){}});
  expect(calls).toEqual(['slope-pick:25','slope-cancel']);
  cleanup();
 });
 it('the slope-pick live proxy sees late activation',()=>{
  let current:any={active:()=>false,pick:()=>{},cancel:()=>{}};
  const proxy=liveSlopePickControl(()=>current);
  expect(proxy.active()).toBe(false);
  current={active:()=>true,pick:()=>{},cancel:()=>{}};
  expect(proxy.active()).toBe(true);
 });
});
