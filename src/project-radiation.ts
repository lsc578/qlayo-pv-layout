import {validRadiation,type RadiationData} from './city-radiation';
import {registerProjectExtension} from './project-extras';

declare module './project-extras' {interface ProjectExtras {radiation?:RadiationData}}

/** Reads the irradiation captured on the project start page, dropping malformed values. */
function readRadiation(raw:unknown):RadiationData|undefined{
 if(!validRadiation(raw as RadiationData|undefined))return undefined;
 const r=raw as RadiationData;
 return {
  monthly:[...r.monthly],
  annualDay:r.annualDay,
  annualYear:r.annualYear,
  source:typeof r.source==='string'?r.source.slice(0,120):'',
  manual:!!r.manual,
 };
}

registerProjectExtension({
 key:'radiation',
 blank:()=>undefined,
 read:raw=>readRadiation(raw),
 open:value=>readRadiation(value),
});
