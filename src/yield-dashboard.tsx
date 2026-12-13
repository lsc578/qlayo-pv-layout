import {NumericInput} from './numeric-input';
import {Icon} from './workbench-ui';
import {tx} from './i18n';
import {correctedMonthlyGhi,lifetimeGeneration,yieldSummary,type YieldConfig} from './yield-config';
import './yield-dashboard.css';

type Props={
 dcCapacity:number;
 config:YieldConfig;
 disabled?:boolean;
 onChange:(config:YieldConfig)=>void;
};

const MONTHS=[1,2,3,4,5,6,7,8,9,10,11,12];

/** Simple grouped bar chart: raw horizontal irradiation vs corrected irradiation. */
function IrradiationChart({config}:{config:YieldConfig}){
 const raw=config.monthlyGhi;
 const corrected=correctedMonthlyGhi(config);
 const peak=Math.max(1,...raw,...corrected)*1.15;
 const width=760,height=210,left=38,right=10,top=12,bottom=28;
 const plotWidth=width-left-right,plotHeight=height-top-bottom;
 const step=plotWidth/12;
 const bar=Math.min(20,step*0.32);
 const y=(v:number)=>top+plotHeight-(v/peak)*plotHeight;
 const ticks=[0,0.25,0.5,0.75,1].map(f=>f*peak);
 return <svg className="yield-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={tx('逐月辐照度图表')} preserveAspectRatio="xMidYMid meet">
  {ticks.map((t,i)=><g key={i}>
   <line x1={left} y1={y(t)} x2={width-right} y2={y(t)} className="yield-chart-grid"/>
   <text x={left-6} y={y(t)+3} className="yield-chart-axis" textAnchor="end">{t.toFixed(1)}</text>
  </g>)}
  {MONTHS.map((m,i)=>{
   const cx=left+step*(i+0.5);
   return <g key={m}>
    <rect x={cx-bar-1} y={y(raw[i])} width={bar} height={Math.max(0,top+plotHeight-y(raw[i]))} className="yield-chart-bar is-raw"/>
    <rect x={cx+1} y={y(corrected[i])} width={bar} height={Math.max(0,top+plotHeight-y(corrected[i]))} className="yield-chart-bar is-corrected"/>
    <text x={cx} y={height-9} className="yield-chart-axis" textAnchor="middle">{m}{tx('月')}</text>
   </g>;
  })}
 </svg>;
}

/** First-year monthly generation bars, in kWh. */
function GenerationChart({monthly}:{monthly:number[]}){
 const values=monthly;
 const peak=Math.max(1,...values)*1.15;
 const width=760,height=240,left=44,right=10,top=16,bottom=30;
 const plotWidth=width-left-right,plotHeight=height-top-bottom;
 const step=plotWidth/12;
 const bar=Math.min(34,step*0.6);
 const y=(v:number)=>top+plotHeight-(v/peak)*plotHeight;
 const ticks=[0,0.25,0.5,0.75,1].map(f=>f*peak);
 return <svg className="yield-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={tx('首年月度发电量图表')} preserveAspectRatio="xMidYMid meet">
  {ticks.map((t,i)=><g key={i}>
   <line x1={left} y1={y(t)} x2={width-right} y2={y(t)} className="yield-chart-grid"/>
   <text x={left-6} y={y(t)+3} className="yield-chart-axis" textAnchor="end">{t.toFixed(0)}</text>
  </g>)}
  {MONTHS.map((m,i)=>{
   const cx=left+step*(i+0.5);
   const value=values[i]??0;
   return <g key={m}>
    <rect x={cx-bar/2} y={y(value)} width={bar} height={Math.max(0,top+plotHeight-y(value))} className="yield-chart-bar is-generation"/>
    <text x={cx} y={y(value)-5} className="yield-chart-value" textAnchor="middle">{value.toFixed(1)}</text>
    <text x={cx} y={height-10} className="yield-chart-axis" textAnchor="middle">{m}{tx('月')}</text>
   </g>;
  })}
 </svg>;
}

/** Full-area dashboard shown instead of the layout canvas in the simulation step. */
export function YieldDashboard({dcCapacity,config,disabled,onChange}:Props){
 const summary=yieldSummary(config,dcCapacity);
 const lifetime=lifetimeGeneration(config,summary.annualGeneration);
 const set=(patch:Partial<YieldConfig>)=>onChange({...config,...patch});
 let cumulative=0;
 return <div className="yield-dashboard">
  <section className="yield-dash-section">
   <header className="yield-dash-heading">
    <h2><Icon name="sun"/>{tx('辐照度数据')}</h2>
    <span>{config.radiationSource||tx('尚未获取')}{config.location?` · ${config.location}`:''}</span>
   </header>
   <div className="yield-chart-legend">
    <span><i className="is-raw"/>{tx('原始辐照')}</span>
    <span><i className="is-corrected"/>{tx('纠偏后辐射')}</span>
    <span className="yield-chart-unit">kWh/m²/day</span>
   </div>
   <IrradiationChart config={config}/>
  </section>

  <div className="yield-dash-columns">
   <section className="yield-dash-section">
    <header className="yield-dash-heading">
     <h2><Icon name="chart"/>{tx('首年月度发电量')}</h2>
     <span>{tx('装机容量')} {dcCapacity.toFixed(1)} kWp</span>
    </header>
    <div className="yield-chart-legend"><span className="yield-chart-unit">kWh</span></div>
    <GenerationChart monthly={summary.monthly}/>
    <p className="yield-dash-footnote">{tx('首年合计')}：{summary.annualGeneration.toFixed(0)} kWh</p>
   </section>

   <section className="yield-dash-section">
    <header className="yield-dash-heading">
     <h2><Icon name="file"/>{tx('25 年发电量')}</h2>
     <div className="yield-degradation-group">
      <label className="yield-degradation">
       {tx('首年衰减')}
       <NumericInput aria-label={tx('首年衰减率 %')} min={0} max={10} step={0.5} disabled={disabled} value={Math.round(config.firstYearDegradation*1000)/10}
        onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=0&&n<=10)set({firstYearDegradation:Math.round(n*10)/1000});}}/>
       <small>%</small>
      </label>
      <label className="yield-degradation">
       {tx('逐年衰减')}
       <NumericInput aria-label={tx('年衰减率 %')} min={0} max={3} step={0.1} disabled={disabled} value={Math.round(config.degradationRate*1000)/10}
        onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isFinite(n)&&n>=0&&n<=3)set({degradationRate:Math.round(n*10)/1000});}}/>
       <small>%</small>
      </label>
     </div>
    </header>
    <div className="yield-lifetime-table">
     <div className="yield-lifetime-head"><span>{tx('年份')}</span><span>{tx('年发电量 kWh')}</span><span>{tx('累计发电量 kWh')}</span></div>
     <div className="yield-lifetime-body">
      {lifetime.rows.map(row=>{
       cumulative+=row.annual;
       return <div className="yield-lifetime-row" key={row.year}>
        <span>{tx('第 {0} 年',row.year)}</span>
        <strong>{row.annual.toFixed(0)}</strong>
        <span>{cumulative.toFixed(0)}</span>
       </div>;
      })}
     </div>
     <div className="yield-lifetime-total"><span>{tx('25 年总计')}</span><strong>{lifetime.total.toFixed(0)}</strong><span>kWh</span></div>
    </div>
   </section>
  </div>
 </div>;
}
