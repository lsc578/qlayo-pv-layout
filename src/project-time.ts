const dayMs=86400000;
const minuteMs=60000;
const formatters=new Map<string,Intl.DateTimeFormat>();

function formatter(zone:string){
 let value=formatters.get(zone);
 if(!value){
  value=new Intl.DateTimeFormat('en',{timeZone:zone,timeZoneName:'longOffset'});
  formatters.set(zone,value);
 }
 return value;
}

export function validTimeZone(zone:unknown):zone is string{
 if(typeof zone!=='string'||!zone||zone.length>100)return false;
 try{formatter(zone);return true;}catch{return false;}
}

export function zoneOffsetMinutes(instant:number,zone:string){
 const label=formatter(zone).formatToParts(instant).find(p=>p.type==='timeZoneName')!.value;
 const match=/^GMT([+-])(\d\d):(\d\d)(?::(\d\d))?$/.exec(label);
 return match?(match[1]==='-'?-1:1)*(Number(match[2])*60+Number(match[3])+Number(match[4]??0)/60):0;
}

export function localDayClock(midnight:number,utcOffset:number,zone?:string){
 if(!zone)return (minute:number)=>[midnight+minute*minuteMs-utcOffset*3600000];
 const offsets=[...new Set([-1,0,1].map(day=>zoneOffsetMinutes(midnight+day*dayMs,zone)))];
 if(offsets.length===1)return (minute:number)=>[midnight+(minute-offsets[0])*minuteMs];
 // At a daylight-saving transition, skip missing civil times and keep both repeated instants.
 return (minute:number)=>offsets.flatMap(offset=>{
  const instant=midnight+(minute-offset)*minuteMs;
  return zoneOffsetMinutes(instant,zone)===offset?[instant]:[];
 }).sort((a,b)=>a-b);
}
