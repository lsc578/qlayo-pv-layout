import {useMemo} from 'react';
import {NumberProperty} from './number-property';
import {NumericInput} from './numeric-input';
import {Icon} from './workbench-ui';
import {tx} from './i18n';
import {
 autoCabinetCapacities,cabinetAllocations,cabinetCapacityIssue,cabinetCapacityList,cabinetCountFromLimit,
 cabinetTotalPower,dcAcRatio,electricalConfigProblem,GRID_VOLTAGES,inverterSelectionCount,
 inverterSelectionPower,recommendCabinets,recommendInverters,resizeCabinetCapacities,
 resizeCabinetNames,withAutoCabinetLayout,
 type CabinetAllocation,type ElectricalConfig,type GridVoltage,type InverterSelection,
} from './electrical-config';
import './electrical-panel.css';

type Props={
 /** Installed DC capacity in kWp, from the placed arrays. */
 dcCapacity:number;
 config:ElectricalConfig;
 disabled?:boolean;
 onChange:(config:ElectricalConfig)=>void;
};

const nextInverterId=(items:InverterSelection[])=>{
 let n=items.length+1;
 while(items.some(i=>i.id===`inv-${n}`))n++;
 return `inv-${n}`;
};
const total=(values:number[])=>values.reduce((a,b)=>a+b,0);

/** Calculation text for one cabinet, e.g. `110 kW × 3 台 + 30 kW × 2 台 = 330 kW`. */
function cabinetFormula(allocation:CabinetAllocation|undefined,capacity:number):string{
 if(allocation&&allocation.terms.length){
  const parts=allocation.terms.map(t=>tx('{0} kW × {1} 台',t.power,t.count)).join(' + ');
  return `${parts} = ${capacity.toFixed(1)} kW`;
 }
 return tx('手动填写 {0} kW',capacity.toFixed(1));
}

/** AC-side configuration: inverter schedule, grid-connected cabinet and grid connection for the whole project. */
export function ElectricalPanel({dcCapacity,config,disabled,onChange}:Props){
 const problem=electricalConfigProblem(config);
 const ratio=useMemo(()=>dcAcRatio(dcCapacity,config),[dcCapacity,config]);
 const selectedPower=useMemo(()=>inverterSelectionPower(config),[config]);
 const selectedCount=useMemo(()=>inverterSelectionCount(config),[config]);
 const allocations=useMemo(()=>cabinetAllocations(config),[config]);
 const autoCapacities=useMemo(()=>autoCabinetCapacities(config),[config]);
 const capacities=useMemo(()=>cabinetCapacityList(config),[config]);
 const names=useMemo(()=>resizeCabinetNames(config.cabinetNames,config.cabinetCount),[config]);
 const issue=useMemo(()=>cabinetCapacityIssue(config),[config]);
 const cabinetPower=cabinetTotalPower(config);
 const unitPower=selectedCount>0?selectedPower/selectedCount:Math.max(1,config.inverterPower/Math.max(1,config.inverterCount));
 const recommendedInverters=useMemo(()=>recommendInverters(dcCapacity,unitPower),[dcCapacity,unitPower]);
 const limitCount=cabinetCountFromLimit(selectedPower,config.cabinetMaxCapacity);
 const recommendedCabinets=limitCount>0?limitCount:recommendCabinets(selectedCount);
 const maxCapacity=config.cabinetMaxCapacity;
 const maxInvertersPerCabinet=maxCapacity>0&&unitPower>0?Math.max(1,Math.floor(maxCapacity/unitPower)):0;
 const set=(patch:Partial<ElectricalConfig>)=>onChange({...config,...patch});
 const commit=(next:ElectricalConfig)=>onChange(withAutoCabinetLayout(next));
 const setSelection=(items:InverterSelection[])=>{
  const next=items.slice(0,50);
  const power=next.reduce((a,i)=>a+i.power*i.count,0);
  const count=next.reduce((a,i)=>a+i.count,0);
  commit({...config,inverterSelection:next,inverterPower:power,inverterCount:count||1});
 };
 const updateItem=(id:string,patch:Partial<InverterSelection>)=>setSelection(config.inverterSelection.map(item=>item.id===id?{...item,...patch}:item));
 const addInverter=()=>{
  const last=config.inverterSelection[config.inverterSelection.length-1];
  setSelection([...config.inverterSelection,{id:nextInverterId(config.inverterSelection),power:last?.power??config.inverterPower,count:1}]);
 };
 const applyMaxCapacity=(value:number)=>{
  if(!Number.isFinite(value)||value<0||value>100000)return;
  commit({...config,cabinetMaxCapacity:Math.round(value)});
 };
 const applyCabinetCount=(count:number)=>{
  const n=Math.min(50,Math.max(0,Math.round(count)));
  const source=config.cabinetPowerMode==='from-inverters'?autoCapacities:capacities;
  const next=resizeCabinetCapacities(source,n,source[source.length-1]??config.inverterPower);
  onChange({...config,cabinetCount:n,cabinetCapacities:next,cabinetNames:resizeCabinetNames(config.cabinetNames,n),cabinetTotalPower:total(next)});
 };
 const setCapacity=(index:number,value:number)=>{
  const next=capacities.map((v,i)=>i===index?value:v);
  set({cabinetCapacities:next,cabinetTotalPower:total(next)});
 };
 const setName=(index:number,value:string)=>{
  const next=resizeCabinetNames(config.cabinetNames,config.cabinetCount);
  next[index]=value.slice(0,40);
  set({cabinetNames:next});
 };
 const setMode=(mode:ElectricalConfig['cabinetPowerMode'])=>{
  if(mode==='manual'&&config.cabinetPowerMode!=='manual'){
   const next=autoCapacities.length?autoCapacities:capacities;
   set({cabinetPowerMode:mode,cabinetCapacities:next,cabinetTotalPower:total(next)});
  }else if(mode==='from-inverters'){
   commit({...config,cabinetPowerMode:mode});
  }else set({cabinetPowerMode:mode});
 };
 const autoInverters=recommendedInverters!==config.inverterCount;
 const autoCabinets=recommendedCabinets!==config.cabinetCount;
 const isManual=config.cabinetPowerMode==='manual';
 return <div className="electrical-panel">
  <div className="element-heading"><h2>{tx('交流配置')}</h2></div>
  <p className="electrical-intro">{tx('设置逆变器、光伏并网柜和并网方案，用于交流侧电气设计。')}</p>

  <section className="electrical-section" aria-label={tx('装机容量')}>
   <div className="electrical-capacity">
    <span className="electrical-capacity-label"><Icon name="module"/>{tx('当前装机容量')}</span>
    <strong>{dcCapacity.toFixed(1)} <small>kWp</small></strong>
   </div>
   <p className="electrical-hint">{tx('容量来自已布置的组件阵列；修改布置后会自动更新。')}</p>
  </section>

  <section className="electrical-section" aria-label={tx('逆变器')}>
   <h3><Icon name="electrical"/>{tx('逆变器')}</h3>
   <NumberProperty textLabel={tx('逆变器总功率')} label={tx('逆变器总功率 kW')} icon="electrical" unit="kW" min={0} max={400000} step={1} value={config.inverterPower} disabled={disabled||config.inverterSelection.length>0} onChange={inverterPower=>set({inverterPower})}/>
   <div className="electrical-row">
    <NumberProperty textLabel={tx('逆变器数量')} label={tx('逆变器数量')} icon="count" unit={tx('台')} min={1} max={200} step={1} value={config.inverterCount} disabled={disabled||config.inverterSelection.length>0} onChange={inverterCount=>set({inverterCount})}/>
    {autoInverters&&config.inverterSelection.length===0&&<button type="button" className="electrical-recommend" disabled={disabled} onClick={()=>set({inverterCount:recommendedInverters})}>{tx('按容量推荐 {0} 台',recommendedInverters)}</button>}
   </div>
   <p className="electrical-hint">{tx('逆变器总功率与数量按选型自动汇总；直流装机 ÷ 单台平均功率向上取整。')}</p>

   <div className="electrical-subhead">
    <span>{tx('逆变器选型')}</span>
    <button type="button" className="electrical-recommend electrical-add-button" disabled={disabled||config.inverterSelection.length>=50} onClick={addInverter}><Icon name="plus"/>{tx('新增逆变器')}</button>
   </div>
   {config.inverterSelection.map((item,index)=><div className="electrical-schedule-row" key={item.id}>
    <span className="electrical-schedule-index">{tx('逆变器 {0}',index+1)}</span>
    <label className="electrical-schedule-input is-power">
     <NumericInput aria-label={tx('逆变器 {0} 规格 kW',index+1)} min={1} max={2000} step={1} disabled={disabled} value={item.power}
      onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=1&&n<=2000)updateItem(item.id,{power:n});}}/>
     <small>kW</small>
    </label>
    <label className="electrical-schedule-input is-count">
     <NumericInput aria-label={tx('逆变器 {0} 台数',index+1)} min={1} max={200} step={1} disabled={disabled} value={item.count}
      onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=1&&n<=200)updateItem(item.id,{count:Math.round(n)});}}/>
     <small>{tx('台')}</small>
    </label>
    <button type="button" className="electrical-icon-button" aria-label={tx('删除逆变器 {0}',index+1)} title={tx('删除')} disabled={disabled} onClick={()=>setSelection(config.inverterSelection.filter(x=>x.id!==item.id))}><Icon name="trash"/></button>
   </div>)}
   {config.inverterSelection.length===0&&<p className="electrical-empty">{tx('尚无逆变器选型，点击“新增逆变器”添加，或使用上方功率与数量估算。')}</p>}
   <div className="electrical-schedule-total">
    <span>{tx('选型合计')}</span>
    <strong>{selectedCount} {tx('台')} · {selectedPower.toFixed(1)} kW</strong>
   </div>
  </section>

  <section className="electrical-section" aria-label={tx('光伏并网柜')}>
   <h3><Icon name="cabinet"/>{tx('光伏并网柜')}</h3>
   <div className="electrical-subhead"><span>{tx('并网柜选型')}</span></div>
   <div className="electrical-row">
    <NumberProperty textLabel={tx('并网柜数量')} label={tx('光伏并网柜数量')} icon="cabinet" unit={tx('面')} min={0} max={50} step={1} value={config.cabinetCount} disabled={disabled} onChange={applyCabinetCount}/>
    <button type="button" className="electrical-recommend" disabled={disabled||config.cabinetCount>=50} onClick={()=>applyCabinetCount(config.cabinetCount+1)}>{tx('新增 1 面')}</button>
   </div>
   <p className="electrical-hint">{tx('根据电网最大允许接入并网柜容量填写数量；设置下方容量上限后将自动增加并网柜。')}</p>
   {autoCabinets&&limitCount===0&&<button type="button" className="electrical-recommend electrical-recommend-wide" disabled={disabled} onClick={()=>applyCabinetCount(recommendedCabinets)}>{tx('每台逆变器配 1 面，推荐 {0} 面',recommendedCabinets)}</button>}
   <div className="electrical-mode-switch" role="group" aria-label={tx('并网柜功率计算方式')}>
    <button type="button" className={!isManual?'is-active':''} disabled={disabled} onClick={()=>setMode('from-inverters')}>{tx('按逆变器选型计算')}</button>
    <button type="button" className={isManual?'is-active':''} disabled={disabled} onClick={()=>setMode('manual')}>{tx('手动填写')}</button>
   </div>

   {names.map((name,index)=>{
    const value=capacities[index]??0;
    const over=maxCapacity>0&&value>maxCapacity+1e-6;
    return <div className="electrical-cabinet-row" key={index}>
     <div className="electrical-cabinet-line">
      <span className="electrical-cabinet-index">{tx('并网柜 {0}',index+1)}</span>
      <label className="electrical-cabinet-name">
       <input data-1p-ignore="true" aria-label={tx('并网柜 {0} 名称',index+1)} placeholder={tx('并网柜 {0}',index+1)} value={name} maxLength={40} disabled={disabled} onChange={e=>setName(index,e.target.value)}/>
      </label>
      {over&&<Icon name="alert"/>}
     </div>
     <div className="electrical-cabinet-line">
      <span className="electrical-cabinet-label">{tx('接入容量')}</span>
      <label className={'electrical-schedule-input'+(over?' is-invalid':'')}>
       <NumericInput aria-label={tx('并网柜 {0} 接入容量 kW',index+1)} min={0} max={100000} step={1} disabled={disabled||!isManual} value={value}
        onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=0&&n<=100000)setCapacity(index,n);}}/>
       <small>kW</small>
      </label>
     </div>
     <div className="electrical-cabinet-line">
      <span className="electrical-cabinet-label electrical-cabinet-label-limit"><Icon name="alert"/>{tx('最大接入容量')}</span>
      <label className="electrical-schedule-input is-limit">
       <NumericInput aria-label={tx('并网柜最大接入容量 kW')} min={0} max={100000} step={1} disabled={disabled} value={config.cabinetMaxCapacity}
        onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=0&&n<=100000)applyMaxCapacity(n);}}/>
       <small>kW</small>
      </label>
     </div>
     <p className="electrical-formula electrical-cabinet-formula">{tx('计算式')}：{cabinetFormula(isManual?undefined:allocations[index],value)}</p>
    </div>;
   })}
   {names.length===0&&<p className="electrical-empty">{tx('尚无并网柜，点击“新增 1 面”添加。')}</p>}
   <p className="electrical-hint">{tx('单柜接入容量不得超过最大接入容量；修改上限后按逆变器选型自动增加并网柜并重新分配每台接入容量。')}</p>
   {maxInvertersPerCabinet>0&&<p className="electrical-hint electrical-hint-tight">{tx('按当前单台平均功率 {0} kW，单柜最多约 {1} 台逆变器。',unitPower.toFixed(0),maxInvertersPerCabinet)}</p>}
   <div className="electrical-schedule-total">
    <span>{tx('容量合计')} <small>{tx('逆变器容量 {0} kW',selectedPower.toFixed(1))}</small></span>
    <strong className={issue?'is-mismatch':''}>{cabinetPower.toFixed(1)} kW</strong>
   </div>
   {issue&&<p className="electrical-capacity-warning" role="alert"><Icon name="alert"/>{issue}</p>}
   <p className="electrical-hint">{tx('自动模式按逆变器选型分配每台并网柜接入容量；手动模式可逐台填写，合计须与逆变器容量一致。')}</p>
   <div className="electrical-ratio">
    <span>{tx('容配比')}</span><strong>{ratio>0?ratio.toFixed(2):'—'}</strong>
    <small>{tx('直流容量 ÷ 交流容量')}</small>
   </div>
  </section>

  <section className="electrical-section" aria-label={tx('并网设置')}>
   <h3><Icon name="site"/>{tx('并网设置')}</h3>
   <div className="electrical-field">
    <span className="electrical-field-label"><Icon name="electrical"/>{tx('并网电压等级')}</span>
    <select aria-label={tx('并网电压等级')} value={config.gridVoltage} disabled={disabled} onChange={e=>set({gridVoltage:Number(e.target.value) as GridVoltage})}>
     {GRID_VOLTAGES.map(v=><option key={v} value={v}>{v<1?`${v*1000} V`:`${v} kV`}</option>)}
    </select>
   </div>
   <div className="electrical-field electrical-field-text">
    <span className="electrical-field-label"><Icon name="edit"/>{tx('并网点')}</span>
    <input data-1p-ignore="true" aria-label={tx('并网点名称')} placeholder={tx('如：10kV 配电房')} value={config.gridPoint} disabled={disabled} maxLength={100} onChange={e=>set({gridPoint:e.target.value})}/>
   </div>
  </section>

  {problem&&<p className="electrical-error" role="status"><Icon name="alert"/>{problem}</p>}
 </div>;
}
