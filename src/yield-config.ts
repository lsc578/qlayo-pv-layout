import {validRadiation,type RadiationData} from './city-radiation';
import {registerProjectExtension} from './project-extras';
import {tx} from './i18n';

/** Days in each calendar month (a non-leap year is used for the simulation). */
export const MONTH_DAYS=[31,28,31,30,31,30,31,31,30,31,30,31] as const;

/** Inputs and corrections used by the generation simulation of a project. */
export type YieldConfig={
 /** Monthly horizontal irradiation before correction, kWh/m²/day, January to December. */
 monthlyGhi:number[];
 /** Monthly multiplier applied to `monthlyGhi`, e.g. 1.05 when PVsyst is 5% higher. */
 correctionFactors:number[];
 /** Performance ratio covering inverter, wiring, soiling and temperature losses (0.5–0.95). */
 performanceRatio:number;
 /** Degradation applied once after the first year, e.g. 0.02 = 2% drop in year 2. */
 firstYearDegradation:number;
 /** Year-on-year yield degradation from year 2 onwards, e.g. 0.005 = 0.5%/year. */
 degradationRate:number;
 /** Where the irradiation data came from (NASA POWER, PVsyst or manual entry). */
 radiationSource:string;
 /** Location label recorded with the irradiation data. */
 location:string;
};

/** Empty starting point: the simulation asks for irradiation data before showing results. */
export const initialYieldConfig:YieldConfig={
 monthlyGhi:Array(12).fill(0),
 correctionFactors:Array(12).fill(1),
 performanceRatio:0.8,
 firstYearDegradation:0.02,
 degradationRate:0.005,
 radiationSource:'',
 location:'',
};

declare module './project-extras' {interface ProjectExtras {yieldSimulation?:YieldConfig}}

const validNumber=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const copyInitial=():YieldConfig=>({
 ...initialYieldConfig,
 monthlyGhi:[...initialYieldConfig.monthlyGhi],
 correctionFactors:[...initialYieldConfig.correctionFactors],
});
const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));

/** Reads a saved simulation config, replacing invalid or missing values with safe defaults. */
export function readYieldConfig(raw:unknown):YieldConfig{
 const d=copyInitial();
 if(!raw||typeof raw!=='object')return d;
 const r=raw as Partial<YieldConfig>;
 const monthly=Array.isArray(r.monthlyGhi)?r.monthlyGhi:[];
 const factors=Array.isArray(r.correctionFactors)?r.correctionFactors:[];
 return {
  monthlyGhi:Array.from({length:12},(_,i)=>{
   const v=monthly[i];
   return validNumber(v)&&v>=0&&v<=20?v:0;
  }),
  correctionFactors:Array.from({length:12},(_,i)=>{
   const v=factors[i];
   return validNumber(v)&&v>=0.5&&v<=1.5?v:1;
  }),
  performanceRatio:validNumber(r.performanceRatio)&&r.performanceRatio>=0.5&&r.performanceRatio<=0.95?r.performanceRatio:d.performanceRatio,
  firstYearDegradation:validNumber(r.firstYearDegradation)&&r.firstYearDegradation>=0&&r.firstYearDegradation<=0.1?r.firstYearDegradation:d.firstYearDegradation,
  degradationRate:validNumber(r.degradationRate)&&r.degradationRate>=0&&r.degradationRate<=0.03?r.degradationRate:d.degradationRate,
  radiationSource:typeof r.radiationSource==='string'?r.radiationSource.slice(0,120):d.radiationSource,
  location:typeof r.location==='string'?r.location.slice(0,120):d.location,
 };
}

/** True when at least one month has usable irradiation data. */
export function hasIrradiation(c:YieldConfig):boolean{
 return c.monthlyGhi.some(v=>v>0);
}

/** Seeds a simulation from the irradiation captured when the project was created. */
export function yieldFromProjectRadiation(config:YieldConfig,radiation:RadiationData|undefined,location:string):YieldConfig|null{
 if(!validRadiation(radiation))return null;
 return {
  ...config,
  monthlyGhi:[...radiation.monthly],
  radiationSource:radiation.manual?tx('手动填写'):radiation.source,
  location,
 };
}

/** Irradiation after applying the monthly correction factors, kWh/m²/day. */
export function correctedMonthlyGhi(c:YieldConfig):number[]{
 return c.monthlyGhi.map((v,i)=>v*(c.correctionFactors[i]??1));
}

/** Correction factors derived from a PVsyst reference series, clamped to a sensible range. */
export function factorsFromReference(ghi:number[],reference:number[]):number[]{
 return Array.from({length:12},(_,i)=>{
  const base=ghi[i]??0;
  const target=reference[i]??0;
  if(base<=0||target<=0)return 1;
  return Math.round(clamp(target/base,0.5,1.5)*1000)/1000;
 });
}

/** Monthly energy in kWh, from horizontal irradiation and DC capacity at STC. */
export function monthlyGeneration(c:YieldConfig,dcCapacityKW:number):number[]{
 const corrected=correctedMonthlyGhi(c);
 return corrected.map((value,i)=>value*MONTH_DAYS[i]*dcCapacityKW*c.performanceRatio);
}

/** Yearly totals used by the summary cards. */
export function yieldSummary(c:YieldConfig,dcCapacityKW:number){
 const monthly=monthlyGeneration(c,dcCapacityKW);
 const annualGeneration=sum(monthly);
 const annualIrradiation=sum(correctedMonthlyGhi(c).map((v,i)=>v*MONTH_DAYS[i]));
 return {
  monthly,
  annualGeneration,
  annualIrradiation,
  specificYield:dcCapacityKW>0?annualGeneration/dcCapacityKW:0,
  capacity:dcCapacityKW,
 };
}

/**
 * 25-year projection. Year 1 is the full first-year yield; year 2 applies the one-off
 * first-year degradation; years 2..N then degrade year on year at `degradationRate`.
 */
export function lifetimeGeneration(c:YieldConfig,firstYear:number,years=25){
 const rate=clamp(validNumber(c.degradationRate)?c.degradationRate:initialYieldConfig.degradationRate,0,0.03);
 const first=clamp(validNumber(c.firstYearDegradation)?c.firstYearDegradation:initialYieldConfig.firstYearDegradation,0,0.1);
 const rows=Array.from({length:years},(_,i)=>{
  const annual=i===0?firstYear:firstYear*(1-first)*Math.pow(1-rate,i);
  return {year:i+1,annual};
 });
 return {rows,total:sum(rows.map(r=>r.annual))};
}

/** Validation message for a simulation config, or null when valid. */
export function yieldConfigProblem(c:YieldConfig):string|null{
 if(c.monthlyGhi.length!==12||c.monthlyGhi.some(v=>!validNumber(v)||v<0||v>20))return tx('逐月辐照度应为 0–20 kWh/m²/day');
 if(c.correctionFactors.length!==12||c.correctionFactors.some(v=>!validNumber(v)||v<0.5||v>1.5))return tx('纠偏系数应为 0.5–1.5');
 if(!validNumber(c.performanceRatio)||c.performanceRatio<0.5||c.performanceRatio>0.95)return tx('系统效率应为 50%–95%');
 if(!validNumber(c.firstYearDegradation)||c.firstYearDegradation<0||c.firstYearDegradation>0.1)return tx('首年衰减率应为 0%–10%');
 if(!validNumber(c.degradationRate)||c.degradationRate<0||c.degradationRate>0.03)return tx('年衰减率应为 0%–3%');
 return null;
}

registerProjectExtension({key:'yieldSimulation',blank:copyInitial,read:readYieldConfig,open:readYieldConfig});
