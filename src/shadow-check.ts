import {localDayClock} from './project-time';
import {validShadowCheckRule,type ShadowCheckRule} from './shadow-check-rule';
import {convexHull} from './shadow-zones';
import {winterRays,type ShadowRays,type SunRay} from './solar';
import {sunAtInstant,validSunSettings,type SunSettings} from './sun-position';
import {tx} from './i18n';

export type ShadowWindow=Pick<SunSettings,'latitude'|'longitude'|'utcOffset'|'timeZone'>&ShadowCheckRule;
export type ShadowLayoutSettings={shadowLatitude?:number;shadowWindow?:ShadowWindow};

export function projectShadowWindow(s:SunSettings):ShadowWindow|undefined{
 const rule=s.shadowCheck;
 if(!rule)return;
 return {days:rule.days,date:rule.days==='year'?`${rule.date.slice(0,4)}-01-01`:rule.date,start:rule.start,end:rule.end,latitude:s.latitude,longitude:s.longitude,utcOffset:s.timeZone?0:s.utcOffset,timeZone:s.timeZone};
}

export function validShadowWindow(v:unknown):v is ShadowWindow{
 return validShadowCheckRule(v)&&validSunSettings({...v,time:v.start,shadowCheck:undefined});
}

export function shadowCheckLabel(s:SunSettings){
 const window=s.shadowCheck;
 if(!window)return tx('项目所在地冬至 · 真太阳时 09:00–15:00');
 const period=window.days==='year'?tx('{0} 年每天',window.date.slice(0,4)):window.date;
 const offset=s.utcOffset;
 const zone=s.timeZone??`UTC${offset>=0?'+':'−'}${Math.abs(offset)}`;
 return `${period} · ${window.start}–${window.end} · ${zone}`;
}

const dayMs=86400000;
const sectors=24;
const shadowSampleMinutes=5;
const minutes=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));
const rayCache=new Map<string,ShadowRays>();

function customRays(w:ShadowWindow):ShadowRays{
 const from=minutes(w.start),to=minutes(w.end),midnights=w.days==='year'?Date.UTC(Number(w.date.slice(0,4)),0,1):Date.parse(w.date+'T00:00:00Z');
 const limit=w.days==='year'?Date.UTC(Number(w.date.slice(0,4))+1,0,1):midnights+dayMs;
 const step=w.days==='year'?shadowSampleMinutes:1;
 const buckets=Array.from({length:sectors},()=>[] as {x:number;z:number}[]);
 for(let day=midnights;day<limit;day+=dayMs){
  const clock=localDayClock(day,w.utcOffset,w.timeZone);
  for(let minute=from;;minute=Math.min(to,minute+step)){
   for(const instant of clock(minute)){
    const s=sunAtInstant(w,instant);
    if(s.y>1e-6)buckets[Math.floor(s.azimuth*sectors/360)%sectors].push({x:s.x/s.y,z:s.z/s.y});
   }
   if(minute===to)break;
  }
 }
 // In horizontal projective coordinates the directional extrema bound every sampled ray.
 // Small azimuth sectors avoid bridging shadows from opposite sides of the roof.
 const envelopes=buckets.filter(b=>b.length).map(b=>convexHull(b).map((p):SunRay=>({...p,y:1})));
 return Object.assign(envelopes.flat(),{envelopes,custom:true});
}

export function layoutShadowRays(o:ShadowLayoutSettings):ShadowRays{
 const window=o.shadowWindow;
 if(!window)return winterRays(o.shadowLatitude);
 const key=JSON.stringify(window),cached=rayCache.get(key);
 if(cached)return cached;
 const rays=customRays(window);
 if(rayCache.size>=8)rayCache.delete(rayCache.keys().next().value!);
 rayCache.set(key,rays);
 return rays;
}
