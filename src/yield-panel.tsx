import {useState} from 'react';
import {NumericInput} from './numeric-input';
import {Icon} from './workbench-ui';
import {tx} from './i18n';
import type {SunSettings} from './sun-position';
import {
 factorsFromReference,hasIrradiation,yieldConfigProblem,yieldSummary,
 type YieldConfig,
} from './yield-config';
import './yield-panel.css';

type Props={
 dcCapacity:number;
 config:YieldConfig;
 sunSettings:SunSettings;
 address:string;
 disabled?:boolean;
 onChange:(config:YieldConfig)=>void;
};

/** Generation simulation: monthly irradiation, correction against PVsyst, and yearly yield. */
export function YieldPanel({dcCapacity,config,address,disabled,onChange}:Props){
 const [editingReference,setEditingReference]=useState(false);
 const [reference,setReference]=useState<number[]>(Array(12).fill(0));
 const summary=yieldSummary(config,dcCapacity);
 const problem=yieldConfigProblem(config);
 const set=(patch:Partial<YieldConfig>)=>onChange({...config,...patch});
 const setMonth=(index:number,value:number)=>{
  const monthly=[...config.monthlyGhi];
  monthly[index]=value;
  set({monthlyGhi:monthly,radiationSource:config.radiationSource||tx('手动填写')});
 };
 const setFactor=(index:number,value:number)=>{
  const factors=[...config.correctionFactors];
  factors[index]=value;
  set({correctionFactors:factors});
 };
 const openReference=()=>{
  setReference(config.monthlyGhi.map((v,i)=>v>0?Math.round(v*config.correctionFactors[i]*100)/100:0));
  setEditingReference(true);
 };
 const applyReference=()=>{
  set({correctionFactors:factorsFromReference(config.monthlyGhi,reference),radiationSource:tx('PVsyst 纠偏')});
  setEditingReference(false);
 };
 return <div className="yield-panel">
  <div className="element-heading"><h2>{tx('发电量模拟')}</h2></div>
  <p className="electrical-intro">{tx('辐照度取自新建项目时录入的数据；按装机容量估算发电量，可用 PVsyst 参考值逐月纠偏。')}</p>

  <section className="electrical-section" aria-label={tx('发电量汇总')}>
   <div className="yield-cards">
    <div className="yield-card"><span><Icon name="module"/>{tx('装机容量')}</span><strong>{dcCapacity.toFixed(1)} <small>kWp</small></strong></div>
    <div className="yield-card is-primary"><span><Icon name="chart"/>{tx('年发电量')}</span><strong>{summary.annualGeneration.toFixed(0)} <small>kWh</small></strong></div>
    <div className="yield-card"><span><Icon name="sun"/>{tx('等效利用小时')}</span><strong>{summary.specificYield.toFixed(0)} <small>h</small></strong></div>
    <div className="yield-card"><span><Icon name="electrical"/>{tx('年辐照量')}</span><strong>{summary.annualIrradiation.toFixed(0)} <small>kWh/m²</small></strong></div>
   </div>
   <p className="electrical-hint">{tx('估算式：月发电量 = 辐照度 kWh/m²/day × 当月天数 × 装机容量 kWp × 系统效率。')}</p>
  </section>

  <section className="electrical-section" aria-label={tx('辐照度数据')}>
   <h3><Icon name="sun"/>{tx('辐照度数据')}</h3>
   <div className="yield-source">
    <span>{tx('数据来源')}</span>
    <strong>{config.radiationSource||tx('尚未获取')}</strong>
    {config.location&&<small>{config.location}</small>}
   </div>
   <div className="yield-actions">
    <button type="button" className="electrical-recommend" disabled={disabled||editingReference||!hasIrradiation(config)} onClick={openReference}>{tx('PVsyst 纠偏')}</button>
   </div>
   {!hasIrradiation(config)&&<p className="electrical-hint">{tx('辐照度数据取自新建项目时录入的数据；如需修改请在下表逐月填写。')}</p>}

   {editingReference&&<div className="yield-reference">
    <p className="yield-reference-title">{tx('按 PVsyst 逐月辐照值自动计算纠偏系数（kWh/m²/day）')}</p>
    <div className="yield-reference-grid">
     {reference.map((value,index)=><label key={index}>
      <span>{index+1}{tx('月')}</span>
      <NumericInput aria-label={tx('PVsyst {0}月辐照度',index+1)} min={0} max={20} step={0.01} value={value}
       onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=0&&n<=20){const next=[...reference];next[index]=n;setReference(next);}}}/>
     </label>)}
    </div>
    <div className="yield-actions">
     <button type="button" className="electrical-recommend" onClick={applyReference}>{tx('应用纠偏')}</button>
     <button type="button" className="electrical-recommend" onClick={()=>setEditingReference(false)}>{tx('取消')}</button>
    </div>
    <p className="electrical-hint">{tx('纠偏系数 = PVsyst 辐照 ÷ 当前辐照，限制在 0.5–1.5；也可在下表直接修改系数。')}</p>
   </div>}

   <div className="yield-table" aria-label={tx('逐月辐照与发电量')}>
    <div className="yield-table-head"><span>{tx('月份')}</span><span>{tx('辐照')}</span><span>{tx('纠偏')}</span><span>{tx('发电 kWh')}</span></div>
    {config.monthlyGhi.map((value,index)=><div className="yield-table-row" key={index}>
     <span className="yield-month">{index+1}{tx('月')}</span>
     <label className="yield-input">
      <NumericInput aria-label={tx('{0}月辐照度 kWh/m²/day',index+1)} min={0} max={20} step={0.01} disabled={disabled} value={value}
       onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=0&&n<=20)setMonth(index,Math.round(n*100)/100);}}/>
     </label>
     <label className={'yield-input'+(config.correctionFactors[index]!==1?' is-adjusted':'')}>
      <NumericInput aria-label={tx('{0}月纠偏系数',index+1)} min={0.5} max={1.5} step={0.01} disabled={disabled} value={config.correctionFactors[index]}
       onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=0.5&&n<=1.5)setFactor(index,Math.round(n*100)/100);}}/>
     </label>
     <strong>{summary.monthly[index].toFixed(0)}</strong>
    </div>)}
    <div className="yield-table-total"><span>{tx('全年')}</span><span>{summary.annualIrradiation.toFixed(0)} kWh/m²</span><span></span><strong>{summary.annualGeneration.toFixed(0)}</strong></div>
   </div>
   {!hasIrradiation(config)&&<p className="electrical-empty">{tx('尚无辐照数据，请在新建项目时录入或在上表逐月填写。')}</p>}
  </section>

  <section className="electrical-section" aria-label={tx('系统效率')}>
   <h3><Icon name="settings"/>{tx('系统效率')}</h3>
   <div className="electrical-field">
    <span className="electrical-field-label"><Icon name="electrical"/>{tx('系统效率 PR')}</span>
    <label className="yield-pr-input">
     <NumericInput aria-label={tx('系统效率 PR %')} min={50} max={95} step={1} disabled={disabled} value={Math.round(config.performanceRatio*100)}
      onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=50&&n<=95)set({performanceRatio:Math.round(n)/100});}}/>
     <small>%</small>
    </label>
   </div>
   <p className="electrical-hint">{tx('系统效率综合逆变器、线损、灰尘和温度损失，默认 80%，可按项目情况调整。')}</p>
   {problem&&<p className="electrical-error" role="status"><Icon name="alert"/>{problem}</p>}
  </section>

  <section className="electrical-section" aria-label={tx('衰减设置')}>
   <h3><Icon name="chart"/>{tx('衰减设置')}</h3>
   <div className="electrical-field">
    <span className="electrical-field-label">{tx('首年衰减率')}</span>
    <label className="yield-pr-input">
     <NumericInput aria-label={tx('首年衰减率 %')} min={0} max={10} step={0.5} disabled={disabled} value={Math.round(config.firstYearDegradation*1000)/10}
      onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=0&&n<=10)set({firstYearDegradation:Math.round(n*10)/1000});}}/>
     <small>%</small>
    </label>
   </div>
   <div className="electrical-field">
    <span className="electrical-field-label">{tx('后续逐年衰减率')}</span>
    <label className="yield-pr-input">
     <NumericInput aria-label={tx('后续逐年衰减率 %')} min={0} max={3} step={0.1} disabled={disabled} value={Math.round(config.degradationRate*1000)/10}
      onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=0&&n<=3)set({degradationRate:Math.round(n*10)/1000});}}/>
     <small>%</small>
    </label>
   </div>
   <p className="electrical-hint">{tx('首年衰减在第 2 年一次性计入；其后各年按逐年衰减率递减。用于 25 年发电量测算。')}</p>
  </section>
 </div>;
}
