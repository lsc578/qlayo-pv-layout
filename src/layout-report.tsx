import {useMemo} from 'react';
import {createPortal} from 'react-dom';
import {analyzeReport,groupLabel,type LifetimeRow} from './report-analysis';
import {footprintArea} from './polygon';
import {initialElectricalConfig,type ElectricalConfig} from './electrical-config';
import {initialYieldConfig,type YieldConfig} from './yield-config';
import type {RoofDesign} from './roof-project';
import type {SunSettings} from './sun-position';
import {locationResolved} from './location-presets';
import {Icon} from './workbench-ui';
import {useDialog} from './use-dialog';
import {tx} from './i18n';
import './layout-report.css';

type Props={name:string;roofs:RoofDesign[];pending:string[];address?:string;sunSettings?:SunSettings;electrical?:ElectricalConfig;yieldConfig?:YieldConfig;aerialImage?:string;onClose:()=>void};

const fmt=(v:number,digits=2)=>Number.isFinite(v)?v.toFixed(digits):'—';

/** First-year monthly generation chart (kWh), with grid lines and value labels. */
function GenerationChart({monthly}:{monthly:number[]}){
 const peak=Math.max(1,...monthly)*1.15;
 const width=720,height=210,left=48,right=10,top=16,bottom=28;
 const pw=width-left-right,ph=height-top-bottom,step=pw/12,bar=Math.min(34,step*0.58);
 const y=(v:number)=>top+ph-(v/peak)*ph;
 return <svg className="layout-report-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={tx('首年月度发电量图表')} preserveAspectRatio="xMidYMid meet">
  {[0,.25,.5,.75,1].map((f,i)=><g key={i}>
   <line x1={left} y1={y(f*peak)} x2={width-right} y2={y(f*peak)} className="layout-report-chart-grid"/>
   <text x={left-6} y={y(f*peak)+3} className="layout-report-chart-axis" textAnchor="end">{Math.round(f*peak)}</text>
  </g>)}
  {monthly.map((v,i)=>{
   const cx=left+step*(i+.5);
   return <g key={i}>
    <rect x={cx-bar/2} y={y(v)} width={bar} height={Math.max(0,top+ph-y(v))} className="layout-report-chart-bar is-energy"/>
    <text x={cx} y={y(v)-4} className="layout-report-chart-value" textAnchor="middle">{Math.round(v)}</text>
    <text x={cx} y={height-8} className="layout-report-chart-axis" textAnchor="middle">{i+1}{tx('月')}</text>
   </g>;
  })}
 </svg>;
}

/** Monthly irradiation chart (kWh/m²/day). */
function IrradiationChart({values}:{values:number[]}){
 const peak=Math.max(1,...values)*1.15;
 const width=720,height=170,left=48,right=10,top=14,bottom=28;
 const pw=width-left-right,ph=height-top-bottom,step=pw/12,bar=Math.min(30,step*0.54);
 const y=(v:number)=>top+ph-(v/peak)*ph;
 return <svg className="layout-report-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={tx('逐月辐照度图表')} preserveAspectRatio="xMidYMid meet">
  {[0,.5,1].map((f,i)=><g key={i}>
   <line x1={left} y1={y(f*peak)} x2={width-right} y2={y(f*peak)} className="layout-report-chart-grid"/>
   <text x={left-6} y={y(f*peak)+3} className="layout-report-chart-axis" textAnchor="end">{fmt(f*peak,1)}</text>
  </g>)}
  {values.map((v,i)=>{
   const cx=left+step*(i+.5);
   return <g key={i}>
    <rect x={cx-bar/2} y={y(v)} width={bar} height={Math.max(0,top+ph-y(v))} className="layout-report-chart-bar is-irr"/>
    <text x={cx} y={height-8} className="layout-report-chart-axis" textAnchor="middle">{i+1}{tx('月')}</text>
   </g>;
  })}
 </svg>;
}

/** 25-year annual generation line/bar chart. */
function LifetimeChart({rows}:{rows:LifetimeRow[]}){
 const peak=Math.max(1,...rows.map(r=>r.annual))*1.12;
 const width=720,height=180,left=48,right=10,top=14,bottom=28;
 const pw=width-left-right,ph=height-top-bottom,step=pw/rows.length,bar=Math.max(2,Math.min(18,step*0.7));
 const y=(v:number)=>top+ph-(v/peak)*ph;
 return <svg className="layout-report-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={tx('25 年发电量图表')} preserveAspectRatio="xMidYMid meet">
  {[0,.5,1].map((f,i)=><g key={i}>
   <line x1={left} y1={y(f*peak)} x2={width-right} y2={y(f*peak)} className="layout-report-chart-grid"/>
   <text x={left-6} y={y(f*peak)+3} className="layout-report-chart-axis" textAnchor="end">{Math.round(f*peak)}</text>
  </g>)}
  {rows.map((r,i)=>{
   const cx=left+step*(i+.5);
   return <rect key={r.year} x={cx-bar/2} y={y(r.annual)} width={bar} height={Math.max(0,top+ph-y(r.annual))} className="layout-report-chart-bar is-energy">
    <title>{tx('第 {0} 年',r.year)}：{fmt(r.annual,0)} kWh</title>
   </rect>;
  })}
  {rows.map((r,i)=>i%5===0||i===rows.length-1?<text key={'t'+r.year} x={left+step*(i+.5)} y={height-8} className="layout-report-chart-axis" textAnchor="middle">{r.year}</text>:null)}
 </svg>;
}

export function LayoutReport({name,roofs,pending,address='',sunSettings,electrical=initialElectricalConfig,yieldConfig=initialYieldConfig,aerialImage,onClose}:Props){
 useDialog('.layout-report-dialog',true,onClose);
 const activeRoofs=roofs.filter(r=>!r.shadingOnly);
 const analysis=useMemo(()=>analyzeReport(activeRoofs,electrical,yieldConfig,analysisCapacity(activeRoofs),pending),[activeRoofs,electrical,yieldConfig,pending]);
 const {statistics:st,generation:g,electrical:el,coverage:cv,findings}=analysis;
 const total=st.total;
 const columns=[
  {key:'count',label:tx('组件数量'),unit:tx('块')},
  {key:'capacity',label:tx('装机量'),unit:'kWp'},
  {key:'area',label:tx('区域面积'),unit:'m²'},
  {key:'moduleArea',label:tx('组件投影面积'),unit:'m²'},
 ] as const;
 type Row={id:string;name:string;type:string;carport:boolean;count:number;capacity:number;area:number;moduleArea:number};
 const rows:Row[]=st.regions.map((r,i):Row=>({
  id:r.id,name:r.name,type:r.type,carport:r.isCarport,
  count:r.count,capacity:r.capacity,area:footprintArea(activeRoofs[i].roof),moduleArea:r.moduleArea,
 }));
 const summarize=(list:Row[])=>list.reduce((a,r)=>({count:a.count+r.count,capacity:a.capacity+r.capacity,area:a.area+r.area,moduleArea:a.moduleArea+r.moduleArea}),{count:0,capacity:0,area:0,moduleArea:0});
 const groups=[
  {label:tx('屋面小计'),rows:rows.filter(r=>!r.carport)},
  {label:tx('车棚小计'),rows:rows.filter(r=>r.carport)},
 ].filter(group=>group.rows.length);
 const cells=(v:{count:number;capacity:number;area:number;moduleArea:number})=><>
  <td>{v.count}</td><td>{fmt(v.capacity)}</td><td>{fmt(v.area)}</td><td>{fmt(v.moduleArea)}</td>
 </>;
 const date=new Date().toLocaleDateString('zh-CN');
 const coord=sunSettings&&locationResolved(sunSettings)?`${fmt(sunSettings.latitude,4)}°N, ${fmt(sunSettings.longitude,4)}°E`:'';
 const irrigated=g?g.monthly.map((energy,i)=>yieldConfig.monthlyGhi[i]*yieldConfig.correctionFactors[i]):[];
 return createPortal(<div className="layout-report-backdrop" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  <section className="layout-report-dialog" role="dialog" aria-modal="true" aria-labelledby="layout-report-title">
   <div className="layout-report-actions">
    <button type="button" className="icon-button" title={tx('打印或另存为 PDF')} aria-label={tx('打印或另存为 PDF')} onClick={()=>window.print()}><Icon name="printer"/></button>
    <button type="button" className="icon-button" aria-label={tx('关闭报告')} title={tx('关闭报告')} onClick={onClose}><Icon name="close"/></button>
   </div>
   <article className="layout-report-sheet">
    <header className="layout-report-cover">
     <h1 id="layout-report-title">{tx('光伏布置方案报告')}</h1>
     <p className="layout-report-subtitle">{name}</p>
     <div className="layout-report-meta">
      {address&&<span>{tx('项目地址')}：{address}</span>}
      {coord&&<span>{tx('坐标')}：{coord}</span>}
      <span>{tx('编制日期')}：{date}</span>
     </div>
    </header>

    <h2>{tx('一、方案总览')}</h2>
    <dl className="layout-report-totals">
     <div><dt>{tx('总装机容量')}</dt><dd>{fmt(total.capacity)} <small>kWp</small></dd></div>
     <div><dt>{tx('组件总数')}</dt><dd>{total.count} <small>{tx('块')}</small></dd></div>
     <div><dt>{tx('屋面展开面积')}</dt><dd>{fmt(total.slopeArea)} <small>m²</small></dd></div>
     <div><dt>{tx('车棚占地面积')}</dt><dd>{fmt(total.carportArea)} <small>m²</small></dd></div>
     {g&&<div><dt>{tx('首年发电量')}</dt><dd>{fmt(g.annual,0)} <small>kWh</small></dd></div>}
     {g&&<div><dt>{tx('等效利用小时')}</dt><dd>{fmt(g.specific,0)} <small>h</small></dd></div>}
     {g&&<div><dt>{tx('25 年累计发电量')}</dt><dd>{fmt(g.lifetimeTotal,0)} <small>kWh</small></dd></div>}
     {g&&<div><dt>{tx('年辐照量')}</dt><dd>{fmt(g.irradiation,0)} <small>kWh/m²</small></dd></div>}
    </dl>

    {aerialImage&&<figure className="layout-report-aerial">
     <img src={aerialImage} alt={tx('项目 3D 鸟瞰图')}/>
     <figcaption>{tx('图 1 · 项目 3D 鸟瞰图')}</figcaption>
    </figure>}

    <h2>{tx('二、装机构成')}</h2>
    <div className="layout-report-table"><table>
     <tbody>
      <tr><th scope="row">{tx('屋面装机量')}</th><td>{fmt(total.roofCapacity)} kWp</td><th scope="row">{tx('车棚装机量')}</th><td>{fmt(total.carportCapacity)} kWp</td></tr>
      <tr><th scope="row">{tx('标准组件')}</th><td>{fmt(total.standardCapacity)} kWp</td><th scope="row">{tx('轻质组件')}</th><td>{fmt(total.lightweightCapacity)} kWp</td></tr>
      <tr><th scope="row">{tx('组件占用面积')}</th><td>{fmt(total.occupiedArea)} m²</td><th scope="row">{tx('水平投影参考')}</th><td>{fmt(total.roofArea)} m²</td></tr>
      <tr><th scope="row">{tx('屋面面积利用率')}</th><td>{fmt(cv.roofUtilization*100,1)} %</td><th scope="row">{tx('直流/交流容配比')}</th><td>{fmt(el.ratio,2)}</td></tr>
     </tbody>
    </table></div>

    {st.groups.length>0&&<>
     <h2>{tx('三、组件配置分析')}</h2>
     <p className="layout-report-note">{tx('按组件规格、安装倾角与朝向归集，用于核对同一方案内配置是否一致。')}</p>
     <div className="layout-report-table"><table>
      <thead><tr><th scope="col">{tx('组件规格 / 倾角 / 朝向')}</th><th scope="col">{tx('数量')}</th><th scope="col">{tx('装机量 kWp')}</th><th scope="col">{tx('涉及区域')}</th></tr></thead>
      <tbody>{st.groups.map((group,i)=><tr key={i}><th scope="row">{groupLabel(group)}</th><td>{group.count}</td><td>{fmt(group.capacity)}</td><td>{group.regions.join(tx('、'))}</td></tr>)}</tbody>
     </table></div>
    </>}

    <h2>{tx('四、电气与并网配置')}</h2>
    <div className="layout-report-table"><table>
     <tbody>
      <tr><th scope="row">{tx('逆变器配置')}</th><td colSpan={3}>{el.formula||'—'} = {fmt(el.inverterPower,1)} kW · {el.inverterCount} {tx('台')}</td></tr>
      <tr><th scope="row">{tx('并网柜数量')}</th><td>{el.cabinets.length} {tx('面')}</td><th scope="row">{tx('并网柜接入容量')}</th><td>{el.cabinets.map(v=>fmt(v,1)).join(' / ')||'—'} kW</td></tr>
      <tr><th scope="row">{tx('并网电压')}</th><td>{el.gridVoltage} kV</td><th scope="row">{tx('并网点')}</th><td>{el.gridPoint||'—'}</td></tr>
     </tbody>
    </table></div>
    {el.issue&&<p className="layout-report-notice" role="status"><Icon name="alert"/>{el.issue}</p>}

    {g&&<>
     <h2>{tx('五、发电量测算')}</h2>
     <p className="layout-report-note">{tx('辐照数据来源')}：{yieldConfig.radiationSource||tx('未标注')} · {tx('系统效率 PR')} {fmt(yieldConfig.performanceRatio*100,0)}% · {tx('首年衰减率')} {fmt(yieldConfig.firstYearDegradation*100,1)}% · {tx('逐年衰减率')} {fmt(yieldConfig.degradationRate*100,1)}%</p>

     <h3 className="layout-report-subhead">{tx('逐月辐照度 kWh/m²/day')}</h3>
     <IrradiationChart values={irrigated}/>

     <h3 className="layout-report-subhead">{tx('首年月度发电量 kWh')} · {tx('合计')} {fmt(g.annual,0)} kWh</h3>
     <GenerationChart monthly={g.monthly}/>

     <h3 className="layout-report-subhead">{tx('25 年发电量 kWh')} · {tx('累计')} {fmt(g.lifetimeTotal,0)} kWh</h3>
     <LifetimeChart rows={g.lifetimeRows}/>
     <div className="layout-report-table layout-report-lifetime"><table>
      <thead><tr><th scope="col">{tx('年份')}</th><th scope="col">{tx('年发电量 kWh')}</th><th scope="col">{tx('累计发电量 kWh')}</th></tr></thead>
      <tbody>{g.lifetimeRows.map(r=><tr key={r.year}><th scope="row">{tx('第 {0} 年',r.year)}</th><td>{fmt(r.annual,0)}</td><td>{fmt(r.cumulative,0)}</td></tr>)}</tbody>
     </table></div>
     <p className="layout-report-note">{tx('测算口径')}：{tx('月发电量 = 月均辐照 × 当月天数 × 装机容量 × 系统效率；第 1 年按首年满发，第 2 年计入首年衰减，其后逐年按衰减率递减。辐照与纠偏系数取自项目数据，计算结果为方案级估算，不作为结算依据。')}</p>
    </>}

    <h2>{g?tx('六、区域明细'):tx('五、区域明细')}</h2>
    {groups.length?<div className="layout-report-table"><table>
     <thead><tr><th scope="col">{tx('区域名称')}</th>{columns.map(c=><th scope="col" key={c.key}>{c.label}<small>{c.unit}</small></th>)}</tr></thead>
     {groups.map(group=><tbody key={group.label}>
      {groups.length>1&&<tr className="layout-report-subtotal"><th scope="row">{group.label}</th>{cells(summarize(group.rows))}</tr>}
      {group.rows.map(r=><tr key={r.id}><th scope="row">{r.name}<small>{r.type}</small></th>{cells(r)}</tr>)}
     </tbody>)}
    </table></div>:<p>{tx('暂无区域')}</p>}

    <h2>{g?tx('七、结论与建议'):tx('六、结论与建议')}</h2>
    <ul className="layout-report-findings">{findings.map((finding,i)=><li key={i} className={'is-'+finding.tone}>{finding.text}</li>)}</ul>

    <footer className="layout-report-footer">
     {tx('说明：面积以屋面展开口径为主，车棚按棚顶水平投影；倾角以水平面为 0°，朝向以北 0°、东 90°、南 180°、西 270° 顺时针计。装机量按当前已布置组件计算。')}
    </footer>
   </article>
  </section>
 </div>,document.body);
}

/** Region capacity derived from the same project statistics used by the report. */
function analysisCapacity(roofs:RoofDesign[]):number{
 return roofs.reduce((sum,r)=>sum+r.arrays.reduce((s,a)=>s+a.rows*a.columns*(a.module?.power??0)/1000,0),0);
}
