export type ShadowCheckRule={days:'date'|'year';date:string;start:string;end:string};

export const validClockTime=(v:unknown):v is string=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export function validCalendarDate(v:unknown):v is string{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const date=new Date(v+'T00:00:00Z');
 return Number.isFinite(date.getTime())&&date.getUTCFullYear()>=1900&&date.getUTCFullYear()<=2100&&date.toISOString().slice(0,10)===v;
}

export function validShadowCheckRule(v:unknown):v is ShadowCheckRule{
 if(!v||typeof v!=='object')return false;
 const rule=v as ShadowCheckRule;
 return (rule.days==='date'||rule.days==='year')&&validCalendarDate(rule.date)&&validClockTime(rule.start)&&validClockTime(rule.end)&&rule.start<rule.end;
}
