import {expect,it} from 'vitest';
import {defaultModule,initial} from './domain';
import {createPanelOcclusion} from './panel-occlusion';
import type {SunRay} from './solar';

const roof={width:20,depth:20};
const obstacle={id:'wall',name:'北侧遮挡',x:0,z:1.1,width:10,depth:.2,height:1,yaw:0};
const rays=[{x:0,y:1,z:1}] as SunRay[];
const panel={...initial,module:defaultModule,rows:1,columns:1,tilt:0,azimuth:180,frontHeight:.3,x:0,z:0};

const occlusion=(tolerance?:number)=>createPanelOcclusion(roof,[obstacle],0,0,rays,[],tolerance);

it('默认零容忍时任何阴影重叠都不布置',()=>{
 expect(occlusion().blocked(panel)).toBe(true);
 expect(occlusion(0).blocked(panel)).toBe(true);
});

it('遮挡比例低于容忍值时允许布置，超过时仍然避让',()=>{
 expect(occlusion(.4).blocked(panel)).toBe(false);
 expect(occlusion(.2).blocked(panel)).toBe(true);
});

it('容忍值被限制在 0–1 之间',()=>{
 expect(occlusion(-1).blocked(panel)).toBe(true);
 expect(occlusion(1).blocked(panel)).toBe(false);
});
