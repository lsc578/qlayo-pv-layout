import {useEffect,useState} from 'react';
import {radiationFromManual,type RadiationData} from './city-radiation';
import {tx} from './i18n';

const MONTHS=['1','2','3','4','5','6','7','8','9','10','11','12'];

type Props={
  radiation?:RadiationData;
  onRadiation:(value:RadiationData|undefined)=>void;
  fetching:boolean;
  error:string;
  onFetch:()=>void;
  coordinateReady:boolean;
};

/** Shows GHI data for the chosen location, with a manual monthly/annual fallback. */
export function RadiationPanel({radiation,onRadiation,fetching,error,onFetch,coordinateReady}:Props){
  const [editing,setEditing]=useState(false);
  const [monthly,setMonthly]=useState<string[]>(Array(12).fill(''));
  const [annual,setAnnual]=useState('');

  useEffect(()=>{
    setMonthly(radiation?radiation.monthly.map(v=>String(v)):Array(12).fill(''));
    setAnnual(radiation?String(Math.round(radiation.annualYear)):'');
  },[radiation]);

  const max=Math.max(1,...(radiation?.monthly??[]));
  const saveManual=()=>{
    const values=monthly.map(v=>Number(v));
    const hasValue=values.some(v=>Number.isFinite(v)&&v>0);
    if(!hasValue)return;
    onRadiation(radiationFromManual(values,annual.trim()?Number(annual):undefined));
    setEditing(false);
  };

  return <section className="radiation-panel" aria-label={tx('辐照度数据')}>
    <div className="radiation-heading">
      <strong>{tx('水平面总辐照量 GHI')}</strong>
      <div className="radiation-actions">
        <button type="button" disabled={!coordinateReady||fetching} onClick={onFetch}>
          {fetching?tx('正在获取 NASA 数据…'):tx('从 NASA 获取')}
        </button>
        <button type="button" onClick={()=>setEditing(v=>!v)}>{editing?tx('取消手动填写'):tx('手动填写')}</button>
      </div>
    </div>
    {radiation&&!editing&&<>
      <div className="radiation-summary">
        <span>{tx('年均')} <b>{radiation.annualDay.toFixed(3)}</b> kWh/m²/day</span>
        <span>{tx('年总量')} <b>{radiation.annualYear.toFixed(0)}</b> kWh/m²</span>
        <span className="radiation-source">{radiation.manual?tx('手动填写'):radiation.source}</span>
      </div>
      <div className="radiation-months" aria-label={tx('逐月辐照量')}>
        {radiation.monthly.map((value,index)=><div className="radiation-month" key={index} title={`${tx('{0}月',index+1)} ${value.toFixed(3)} kWh/m²/day`}>
          <span className="radiation-bar" style={{height:`${Math.max(4,value/max*54)}px`}}/>
          <small>{MONTHS[index]}</small>
        </div>)}
      </div>
    </>}
    {!radiation&&!editing&&<p className="radiation-empty" role="status">
      {tx('选择城市后自动载入 NASA 辐照数据；未收录地点将按经纬度自动抓取，也可手动填写。')}
    </p>}
    {fetching&&<p className="radiation-status" role="status">{tx('正在从 NASA POWER 抓取逐月与年度辐照数据…')}</p>}
    {error&&<p className="radiation-error" role="alert">{tx('自动获取失败：{0}。可手动填写逐月与年度数据。',error)}</p>}
    {editing&&<div className="radiation-manual">
      <p className="radiation-note">{tx('逐月单位为 kWh/m²/day；年度为年总量 kWh/m²，留空则由逐月均值推算。')}</p>
      <div className="radiation-manual-grid">
        {monthly.map((value,index)=><label key={index}>
          <span>{tx('{0}月',index+1)}</span>
          <input type="number" min="0" max="20" step="0.001" value={value}
            onChange={e=>setMonthly(list=>list.map((v,i)=>i===index?e.target.value:v))}/>
        </label>)}
        <label className="radiation-annual-input">
          <span>{tx('年度总量')}</span>
          <input type="number" min="0" step="0.1" value={annual} onChange={e=>setAnnual(e.target.value)} placeholder={tx('可选')}/>
        </label>
      </div>
      <div className="radiation-manual-actions">
        <button type="button" onClick={()=>setEditing(false)}>{tx('取消')}</button>
        <button type="button" className="start-entry-button" onClick={saveManual}>{tx('保存辐照数据')}</button>
      </div>
    </div>}
  </section>;
}
