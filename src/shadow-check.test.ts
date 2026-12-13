import {expect,it} from 'vitest';
import {autoLayout,tableSpacing} from './auto-layout';
import {defaultModule,initial} from './domain';
import {layoutSignatureFor} from './layout-state';
import {createPanelOcclusion} from './panel-occlusion';
import {localDayClock} from './project-time';
import {createRoofOcclusion} from './array-shadows';
import {lightModule} from './pitched-roof';
import {newRoof} from './roof-project';
import {winterCheckLines} from './roof-shadows';
import {layoutShadowRays,projectShadowWindow} from './shadow-check';
import {winterRays} from './solar';
import {daylightMinutes,sunPosition,type SunSettings} from './sun-position';
import {parseWorkspace} from './workspace-file';

const site:SunSettings={latitude:13.686186810664786,longitude:100.28838359489819,utcOffset:8,timeZone:'Asia/Bangkok',date:'2026-06-21',time:'12:20',locationMode:'manual'};
const annual={...site,shadowCheck:{days:'year' as const,date:'2026-01-01',start:'08:00',end:'16:00'}};
const options={portrait:true,tilt:20,edge:.5,gap:1,maxColumns:18,shadowLatitude:site.latitude,frontHeight:.3,wallHeight:0};
const roof={width:18,depth:20};
const northObstacle={id:'north',name:'北侧障碍物',x:0,z:-4,width:3,depth:1,height:4,yaw:0};

it('泰国当地时间与 UTC+7 相同，并识别夏至和冬至太阳从相反方向照射',()=>{
 const june=sunPosition(site),december=sunPosition({...site,date:'2026-12-21'});
 expect(june).toEqual(sunPosition({...site,timeZone:undefined,utcOffset:7}));
 expect(june).toEqual(sunPosition({...site,timeZone:undefined,utcOffset:8,time:'13:20'}));
 expect(june.z).toBeLessThan(0);
 expect(december.z).toBeGreaterThan(0);
 expect(daylightMinutes(site)).toEqual(daylightMinutes({...site,utcOffset:7,timeZone:undefined}));
});

it('全年校核将反向阴影传递到排距、屋面避让和 3D 校核范围',()=>{
 const shadowWindow=projectShadowWindow(annual)!,rule={...options,shadowWindow};
 const rays=layoutShadowRays(rule),winter=winterRays(site.latitude);
 expect(rays.some(r=>r.z<0)).toBe(true);
 expect(rays.some(r=>r.z>0)).toBe(true);
 expect(tableSpacing(rule).recommended).toBeGreaterThan(tableSpacing(options).recommended);
 const p={...initial,rows:1,columns:1,tilt:0,azimuth:180,frontHeight:.3,x:0,z:-2.2};
 expect(createPanelOcclusion(roof,[northObstacle],0,0,winter).blocked(p)).toBe(false);
 const model=createPanelOcclusion(roof,[northObstacle],0,0,rays);
 expect(model.blocked(p)).toBe(true);
 const array=autoLayout(roof,[northObstacle],rule);
 expect(array.count).toBeGreaterThan(0);
 expect(array.arrays.some(model.blocked)).toBe(false);
 const area={...newRoof(),roof,obstacles:[northObstacle],layoutOptions:rule};
 const display=winterCheckLines([area],rays);
 expect(display.length).toBeGreaterThan(0);
 expect(display.some((z,i)=>i%3===2&&z>-2.7)).toBe(true);
 expect(layoutSignatureFor(area,.5)).not.toBe(layoutSignatureFor({...area,layoutOptions:options},.5));
});

it('指定日期支持区间端点，且整段无日照时停止自动布置',()=>{
 const single={...site,shadowCheck:{days:'date' as const,date:site.date,start:'12:19',end:'12:20'}};
 const rays=layoutShadowRays({shadowWindow:projectShadowWindow(single)});
 expect(rays).toHaveLength(2);
 const end=sunPosition(site);
 expect(rays).toContainEqual({x:end.x/end.y,y:1,z:end.z/end.y});
 const night={...single,shadowCheck:{...single.shadowCheck,start:'00:00',end:'01:00'}};
 const rule={...options,shadowWindow:projectShadowWindow(night)};
 expect(layoutShadowRays(rule)).toHaveLength(0);
 expect(()=>autoLayout(roof,[],rule)).toThrow();
});

it.each([defaultModule,lightModule])('坡面布置与事后校核使用同一自定义规则',module=>{
 const pitch={kind:'gable' as const,axis:'z' as const,high:-1 as const,percent:10,eave:8};
 const layoutOptions={...options,pitch,module,shadowWindow:projectShadowWindow(annual)};
 const region={...newRoof(),roof,pitch,wallHeight:0,obstacles:[northObstacle],layoutOptions,moduleSpec:module};
 const result=autoLayout(roof,region.obstacles,layoutOptions);
 expect(result.count).toBeGreaterThan(0);
 expect(result.arrays.some(createRoofOcclusion(region).blocked)).toBe(false);
});

it('保留旧项目的冬至默认规则，并保存和验证自定义规则与时区',()=>{
 const area=newRoof();
 const project={version:3,name:'泰国测试',roofs:[area],activeId:area.id,solarHour:11,backgroundColor:'#ffffff',groundColor:'#dddddd'};
 const legacy=parseWorkspace(JSON.stringify(project));
 expect(projectShadowWindow(legacy.sunSettings??site)).toBeUndefined();
 const reopened=parseWorkspace(JSON.stringify({...project,sunSettings:annual}));
 expect(reopened.sunSettings).toEqual(annual);
 for(const patch of [{timeZone:'Asia/Invalid'},{shadowCheck:{...annual.shadowCheck,end:'07:00'}}]){
  expect(()=>parseWorkspace(JSON.stringify({...project,sunSettings:{...annual,...patch}}))).toThrow();
 }
});

it('夏令时跳过缺失的本地时间，并保留回拨时的两个实际时刻',()=>{
 const zone='America/New_York';
 expect(localDayClock(Date.UTC(2026,2,8),0,zone)(150)).toEqual([]);
 const repeated=localDayClock(Date.UTC(2026,10,1),0,zone)(90);
 expect(repeated).toEqual([Date.UTC(2026,10,1,5,30),Date.UTC(2026,10,1,6,30)]);
});
