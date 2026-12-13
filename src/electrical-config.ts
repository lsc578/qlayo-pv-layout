import {registerProjectExtension} from './project-extras';
import {tx} from './i18n';

/** Grid connection voltage levels, in kV, offered in the AC configuration panel. */
export const GRID_VOLTAGES=[0.4,10,20,35] as const;
export type GridVoltage=typeof GRID_VOLTAGES[number];

/** One inverter model in the equipment schedule: nameplate power (kW) and quantity. */
export type InverterSelection={id:string;power:number;count:number};
/** `manual`: each cabinet capacity is typed in; `from-inverters`: capacities come from the inverter schedule. */
export type CabinetPowerMode='manual'|'from-inverters';

/** The AC-side configuration of a PV project: inverter, grid-connected cabinet and grid connection. */
export type ElectricalConfig={
 /** Total nameplate power of all inverters in kW (sum of the detailed selection). */
 inverterPower:number;
 /** Number of inverters (quick estimate / single-model summary). */
 inverterCount:number;
 /** Detailed inverter schedule; each row may have a different power and quantity. */
 inverterSelection:InverterSelection[];
 /** Number of grid-connected cabinets. */
 cabinetCount:number;
 /** Where the cabinet capacities come from. */
 cabinetPowerMode:CabinetPowerMode;
 /** Legacy/manual total cabinet power in kW; kept in sync with the sum of `cabinetCapacities`. */
 cabinetTotalPower:number;
 /** Connection capacity of each grid-connected cabinet in kW, one entry per cabinet. */
 cabinetCapacities:number[];
 /** Hand-entered upper limit for one cabinet's connection capacity in kW; 0 means no limit. */
 cabinetMaxCapacity:number;
 /** Name of each grid-connected cabinet, one entry per cabinet. */
 cabinetNames:string[];
 /** Grid connection voltage level in kV. */
 gridVoltage:GridVoltage;
 /** Free-form name of the grid connection point. */
 gridPoint:string;
};

/** A sensible starting configuration for a new project. */
export const initialElectricalConfig:ElectricalConfig={
 inverterPower:110,
 inverterCount:1,
 inverterSelection:[{id:'inv-1',power:110,count:1}],
 cabinetCount:1,
 cabinetPowerMode:'from-inverters',
 cabinetTotalPower:110,
 cabinetCapacities:[110],
 cabinetMaxCapacity:400,
 cabinetNames:['并网柜 1'],
 gridVoltage:0.4,
 gridPoint:'',
};

declare module './project-extras' {interface ProjectExtras {electrical?:ElectricalConfig}}

const clampInt=(v:unknown,min:number,max:number,fallback:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?Math.round(v):fallback;
const validPower=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=1&&v<=2000;
const validCapacity=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100000;
const round1=(v:number)=>Math.round(v*10)/10;
const cloneInitial=():ElectricalConfig=>({
 ...initialElectricalConfig,
 inverterSelection:initialElectricalConfig.inverterSelection.map(x=>({...x})),
 cabinetCapacities:[...initialElectricalConfig.cabinetCapacities],
 cabinetNames:[...initialElectricalConfig.cabinetNames],
});
const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);
const defaultCabinetName=(index:number)=>tx('并网柜 {0}',index+1);

/** Reads the inverter schedule from a file, seeding it from the legacy power/count fields when absent. */
function readSelection(raw:unknown,fallbackPower:number,fallbackCount:number):InverterSelection[]{
 const seed=():InverterSelection[]=>[{id:'inv-1',power:fallbackPower,count:fallbackCount}];
 if(!Array.isArray(raw))return seed();
 const out:InverterSelection[]=[];
 raw.slice(0,50).forEach((item,index)=>{
  if(!item||typeof item!=='object')return;
  const r=item as Partial<InverterSelection>;
  out.push({
   id:typeof r.id==='string'&&r.id?r.id.slice(0,40):`inv-${index+1}`,
   power:validPower(r.power)?r.power:fallbackPower,
   count:clampInt(r.count,1,200,fallbackCount),
  });
 });
 return out.length?out:seed();
}

/** Total AC power of the inverter schedule (kW); falls back to the quick power/count fields. */
export function inverterSelectionPower(c:ElectricalConfig):number{
 const list=c.inverterSelection;
 if(Array.isArray(list)&&list.length){
  let total=0;
  for(const item of list)if(item&&Number.isFinite(item.power)&&Number.isFinite(item.count))total+=item.power*item.count;
  if(total>0)return total;
 }
 return c.inverterPower;
}

/** Total number of inverters in the detailed schedule. */
export function inverterSelectionCount(c:ElectricalConfig):number{
 const list=c.inverterSelection;
 if(Array.isArray(list)&&list.length){
  let total=0;
  for(const item of list)if(item&&Number.isFinite(item.count))total+=item.count;
  if(total>0)return Math.min(200,total);
 }
 return c.inverterCount;
}

/** Human-readable calculation, e.g. `110 kW × 3 台 + 50 kW × 2 台`. */
export function inverterSelectionFormula(c:ElectricalConfig):string{
 const list=c.inverterSelection;
 if(Array.isArray(list)&&list.length)return list.map(i=>tx('{0} kW × {1} 台',i.power,i.count)).join(' + ');
 return tx('{0} kW × {1} 台',c.inverterPower,c.inverterCount);
}

/** Individual inverter units expanded from the schedule; used to keep whole inverters inside one cabinet. */
function inverterUnits(c:ElectricalConfig):number[]{
 const out:number[]=[];
 for(const item of c.inverterSelection??[]){
  if(!item||!validPower(item.power))continue;
  const qty=clampInt(item.count,1,200,1);
  for(let i=0;i<qty;i++)out.push(item.power);
 }
 return out;
}

/** Padded cabinet names for the requested count, with a sensible name for new cabinets. */
export function resizeCabinetNames(list:string[],count:number):string[]{
 const n=clampInt(count,0,50,0);
 return Array.from({length:n},(_,i)=>{
  const value=list?.[i];
  return typeof value==='string'&&value.trim()?value.trim().slice(0,40):defaultCabinetName(i);
 });
}

/** Name shown for one cabinet, falling back to `并网柜 N`. */
export function cabinetNameAt(c:ElectricalConfig,index:number):string{
 const value=c.cabinetNames?.[index];
 return typeof value==='string'&&value.trim()?value.trim():defaultCabinetName(index);
}

/** Cabinet count needed so each cabinet stays within the hand-entered capacity limit. */
export function cabinetCountFromLimit(powerKW:number,maxKW:number):number{
 if(!Number.isFinite(powerKW)||powerKW<=0)return 0;
 if(!Number.isFinite(maxKW)||maxKW<=0)return 0;
 return Math.max(1,Math.min(50,Math.ceil(powerKW/maxKW)));
}

/** Capacities for the requested cabinet count, padded with `fallback` and capped at 50 entries. */
export function resizeCabinetCapacities(list:number[],count:number,fallback:number):number[]{
 const n=clampInt(count,0,50,0);
 return Array.from({length:n},(_,i)=>validCapacity(list?.[i])?list[i]:fallback);
}

/** One term of a cabinet's calculation, e.g. 110 kW × 3 台. */
export type CabinetTerm={power:number;count:number};
/** Which inverter models are connected to each cabinet, and the resulting capacity. */
export type CabinetAllocation={capacity:number;terms:CabinetTerm[]};

/** Allocates whole inverters to cabinets, filling each cabinet up to `cabinetMaxCapacity` before the next.
 * The terms are kept so the UI can show a calculation for each individual cabinet. */
export function cabinetAllocations(c:ElectricalConfig):CabinetAllocation[]{
 const count=clampInt(c.cabinetCount,0,50,0);
 if(!count)return [];
 const units=inverterUnits(c);
 const max=validCapacity(c.cabinetMaxCapacity)?c.cabinetMaxCapacity:0;
 const bins:CabinetAllocation[]=Array.from({length:count},()=>({capacity:0,terms:[]}));
 const add=(bin:number,unit:number)=>{
  bins[bin].capacity+=unit;
  const term=bins[bin].terms.find(t=>Math.abs(t.power-unit)<1e-6);
  if(term)term.count++;
  else bins[bin].terms.push({power:unit,count:1});
 };
 if(max>0&&units.length){
  let bin=0;
  for(const unit of units){
   if(bins[bin].capacity+unit>max+1e-6&&bin<count-1)bin++;
   add(bin,unit);
  }
  // Extra cabinets (added by hand) share the load evenly instead of leaving an empty one.
  if(bins[bins.length-1].capacity===0&&bins.every(b=>b.capacity<=max+1e-6)){
   const average=sum(bins.map(b=>b.capacity))/count;
   return bins.map(()=>({capacity:average,terms:[]}));
  }
  return bins;
 }
 const average=inverterSelectionPower(c)/count;
 return bins.map((bin,i)=>i<units.length?{capacity:units[i],terms:[{power:units[i],count:1}]}:{capacity:average,terms:[]});
}

/** Cabinet capacities derived from the inverter schedule. */
export function autoCabinetCapacities(c:ElectricalConfig):number[]{
 return cabinetAllocations(c).map(a=>a.capacity);
}

/** Recalculates cabinet count, names and capacities from the inverter schedule and the capacity limit. */
export function withAutoCabinetLayout(c:ElectricalConfig):ElectricalConfig{
 if(c.cabinetPowerMode!=='from-inverters')return c;
 const power=inverterSelectionPower(c);
 const max=validCapacity(c.cabinetMaxCapacity)?c.cabinetMaxCapacity:0;
 const count=power<=0?0:(max>0?cabinetCountFromLimit(power,max):recommendCabinets(inverterSelectionCount(c)));
 const capacities=autoCabinetCapacities({...c,cabinetCount:count});
 return {...c,cabinetCount:count,cabinetCapacities:capacities,cabinetNames:resizeCabinetNames(c.cabinetNames,count),cabinetTotalPower:sum(capacities)};
}

/** The capacities currently shown: derived in automatic mode, stored in manual mode. */
export function cabinetCapacityList(c:ElectricalConfig):number[]{
 if(c.cabinetPowerMode==='from-inverters')return autoCabinetCapacities(c);
 const count=clampInt(c.cabinetCount,0,50,0);
 const list=Array.isArray(c.cabinetCapacities)?c.cabinetCapacities:[];
 return resizeCabinetCapacities(list,count,inverterSelectionPower(c)/Math.max(1,count));
}

/** Effective total power of the grid-connected cabinets (kW). */
export function cabinetTotalPower(c:ElectricalConfig):number{
 const list=cabinetCapacityList(c);
 return list.length?sum(list):(c.cabinetPowerMode==='manual'?c.cabinetTotalPower:inverterSelectionPower(c));
}

/** Warning shown when manual cabinet capacities do not add up to the inverter capacity, or exceed the limit. */
export function cabinetCapacityIssue(c:ElectricalConfig):string|null{
 const units=inverterUnits(c);
 if(!units.length)return null;
 const max=validCapacity(c.cabinetMaxCapacity)?c.cabinetMaxCapacity:0;
 if(max>0){
  const largest=Math.max(...units);
  if(largest>max+1e-6)return tx('单台逆变器功率 {0} kW 超过单柜最大接入容量 {1} kW，请调整容量限制或选型',largest,max);
 }
 const list=cabinetCapacityList(c);
 if(!list.length)return null;
 if(max>0)for(let i=0;i<list.length;i++){
  if(list[i]>max+1e-6)return tx('容量超限：{0} 接入容量 {1} kW 超过最大接入容量 {2} kW',cabinetNameAt(c,i),round1(list[i]),max);
 }
 const total=sum(list);
 const target=inverterSelectionPower(c);
 if(Math.abs(total-target)>0.01)return tx('容量不匹配：并网柜接入容量合计 {0} kW，逆变器容量 {1} kW，相差 {2} kW',round1(total),round1(target),round1(total-target));
 return null;
}

/** Reads a config from a file, dropping invalid fields while keeping older projects loadable. */
export function readElectricalConfig(raw:unknown):ElectricalConfig{
 const d=cloneInitial();
 if(!raw||typeof raw!=='object')return d;
 const r=raw as Partial<ElectricalConfig>;
 const legacyPower=validPower(r.inverterPower)?r.inverterPower:d.inverterPower;
 const legacyCount=clampInt(r.inverterCount,1,200,d.inverterCount);
 const selectionPresent=Array.isArray(r.inverterSelection);
 const inverterSelection=readSelection(r.inverterSelection,Math.min(2000,legacyPower),legacyCount);
 const selectionConfig={...d,inverterSelection};
 const inverterPower=selectionPresent
  ?(inverterSelection.length
    ?inverterSelectionPower(selectionConfig)
    :typeof r.inverterPower==='number'&&Number.isFinite(r.inverterPower)&&r.inverterPower>=0&&r.inverterPower<=400000?r.inverterPower:d.inverterPower)
  :legacyPower*legacyCount;
 const inverterCount=selectionPresent&&inverterSelection.length?inverterSelectionCount(selectionConfig):legacyCount;
 const cabinetPowerMode:CabinetPowerMode=r.cabinetPowerMode==='manual'||r.cabinetPowerMode==='from-inverters'?r.cabinetPowerMode:d.cabinetPowerMode;
 const cabinetMaxCapacity=validCapacity(r.cabinetMaxCapacity)?r.cabinetMaxCapacity:d.cabinetMaxCapacity;
 const countProvided=typeof r.cabinetCount==='number'&&Number.isFinite(r.cabinetCount);
 let cabinetCount=countProvided?clampInt(r.cabinetCount,0,50,d.cabinetCount):d.cabinetCount;
 if(!countProvided&&cabinetPowerMode==='from-inverters'&&cabinetMaxCapacity>0){
  cabinetCount=Math.max(cabinetCount,cabinetCountFromLimit(inverterPower,cabinetMaxCapacity));
 }
 const cabinetNames=resizeCabinetNames(Array.isArray(r.cabinetNames)?r.cabinetNames:[],cabinetCount);
 const parsed={
  ...d,inverterPower,inverterCount,inverterSelection,
  cabinetCount,cabinetPowerMode,cabinetMaxCapacity,cabinetNames,
 };
 const stored=Array.isArray(r.cabinetCapacities)?r.cabinetCapacities:[];
 const legacyTotal=validCapacity(r.cabinetTotalPower)?r.cabinetTotalPower:inverterSelectionPower(parsed);
 const perCabinet=cabinetCount>0?legacyTotal/cabinetCount:0;
 const capacities=resizeCabinetCapacities(
  stored.length?stored:Array.from({length:Math.min(50,cabinetCount)},()=>perCabinet),
  cabinetCount,perCabinet,
 );
 const voltage=typeof r.gridVoltage==='number'&&(GRID_VOLTAGES as readonly number[]).includes(r.gridVoltage)?r.gridVoltage as GridVoltage:d.gridVoltage;
 return {
  inverterPower,inverterCount,inverterSelection,
  cabinetCount,cabinetPowerMode,cabinetMaxCapacity,cabinetNames,
  cabinetCapacities:capacities,
  cabinetTotalPower:sum(capacities),
  gridVoltage:voltage,
  gridPoint:typeof r.gridPoint==='string'?r.gridPoint.slice(0,100):d.gridPoint,
 };
}

/** Inverter count that covers the installed DC capacity, rounded up. */
export function recommendInverters(dcCapacityKW:number,inverterPowerKW:number):number{
 if(!Number.isFinite(dcCapacityKW)||dcCapacityKW<=0||!Number.isFinite(inverterPowerKW)||inverterPowerKW<=0)return 1;
 return Math.max(1,Math.min(200,Math.ceil(dcCapacityKW/inverterPowerKW)));
}

/** One AC cabinet per inverter by default, unless there is no inverter. */
export function recommendCabinets(inverterCount:number):number{
 return Math.max(1,Math.min(200,inverterCount));
}

/** DC/AC ratio for the given configuration, or 0 when the AC side is not sized yet. */
export function dcAcRatio(dcCapacityKW:number,c:ElectricalConfig):number{
 const ac=inverterSelectionPower(c);
 return ac>0?dcCapacityKW/ac:0;
}

/** Validation message for a config, or null when it is valid. */
export function electricalConfigProblem(c:ElectricalConfig):string|null{
 if(!Number.isFinite(c.inverterPower)||c.inverterPower<0||c.inverterPower>400000)return tx('逆变器总功率应为 0–400000 kW');
 if(!Number.isInteger(c.inverterCount)||c.inverterCount<1||c.inverterCount>200)return tx('逆变器数量应为 1–200');
 if(!Array.isArray(c.inverterSelection)||c.inverterSelection.length>50)return tx('逆变器选型最多 50 条');
 for(const item of c.inverterSelection){
  if(!item||!validPower(item.power))return tx('逆变器功率应为 1–2000 kW');
  if(!Number.isInteger(item.count)||item.count<1||item.count>200)return tx('逆变器数量应为 1–200');
 }
 if(!Number.isInteger(c.cabinetCount)||c.cabinetCount<0||c.cabinetCount>50)return tx('光伏并网柜数量应为 0–50');
 if(!Array.isArray(c.cabinetCapacities)||c.cabinetCapacities.length>50)return tx('并网柜容量最多 50 条');
 for(const value of c.cabinetCapacities)if(!validCapacity(value))return tx('并网柜容量应为 0–100000 kW');
 if(!validCapacity(c.cabinetMaxCapacity))return tx('并网柜最大接入容量应为 0–100000 kW');
 if(!Array.isArray(c.cabinetNames)||c.cabinetNames.length>50)return tx('并网柜名称最多 50 条');
 for(const name of c.cabinetNames)if(typeof name!=='string'||name.length>40)return tx('并网柜名称过长');
 if(c.cabinetPowerMode!=='manual'&&c.cabinetPowerMode!=='from-inverters')return tx('并网柜功率计算方式无效');
 if(!Number.isFinite(c.cabinetTotalPower)||c.cabinetTotalPower<0||c.cabinetTotalPower>1000000)return tx('并网柜总功率应为 0–1000000 kW');
 if(!(GRID_VOLTAGES as readonly number[]).includes(c.gridVoltage))return tx('并网电压等级无效');
 if(c.gridPoint.length>100)return tx('并网点名称过长');
 return null;
}

registerProjectExtension({key:'electrical',blank:cloneInitial,read:readElectricalConfig,open:readElectricalConfig});
