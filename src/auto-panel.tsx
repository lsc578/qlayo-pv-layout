import {useEffect,useRef,type ReactNode} from 'react';
import {Icon,ModeSwitch} from './workbench-ui';
import {DEFAULT_WORKBENCH_ALIGNMENT,layoutAzimuth,normalizeAzimuth,resolvedRoofEdge,roofEdgeAzimuth,tableSpacing,type LayoutOptions} from './auto-layout';
import {gableSpans} from './pitched-roof';
import {NumberProperty} from './number-property';
import {AngleInput} from './angle-input';
import {tx} from './i18n';
import {DEFAULT_FRONT_HEIGHT} from './domain';
import {MAX_FLAT_TABLE_ROWS} from './project-limits';
import type {Footprint} from './polygon';

type Props={
 roofId?:string;
 options:LayoutOptions;
 roof:Footprint;
 onChange:(value:LayoutOptions)=>void;
 disabled:boolean;
 edge:number;
 ridgeEdge:number;
 ridgeDirectionEdge:number;
 hasVentilator?:boolean;
 onEdge:(value:number)=>void;
 onRidgeEdge:(value:number)=>void;
 onRidgeDirectionEdge:(value:number)=>void;
 onResetEdges?:()=>void;
 onEditArea:()=>void;
 /** Slope start picking: which slope is being picked, and controls. */
 slopePick?:{side:number}|null;
 onPickSlopeStart?:(side:number)=>void;
 onClearSlopeStart?:(side:number)=>void;
 limitSettings?:ReactNode;
 extraSettings?:ReactNode;
 revealExtra?:string;
};

function Field({icon,label,mode,compact=false,children}:{icon:string;label:string;mode?:ReactNode;compact?:boolean;children:ReactNode}){
 return <div className={'layout-field'+(mode?' has-mode':'')+(compact?' has-compact-value':'')}>
  <span className="layout-field-label"><Icon name={icon}/><span>{label}</span></span>
  {mode}{mode?<div className="layout-mode-value">{children}</div>:children}
 </div>;
}

export function AutoPanel({roofId,options,roof,onChange,disabled,edge,ridgeEdge,ridgeDirectionEdge,hasVentilator,onEdge,onRidgeEdge,onRidgeDirectionEdge,onResetEdges,onEditArea,slopePick,onPickSlopeStart,onClearSlopeStart,limitSettings,extraSettings,revealExtra}:Props){
 const more=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{if(revealExtra&&more.current)more.current.open=true;},[revealExtra]);
 if(options.carport)return null;
 const lightweight=options.module?.kind==='lightweight';
 const rows=options.tableRows??1;
 const alignment=options.alignment??DEFAULT_WORKBENCH_ALIGNMENT;
 const centered=alignment==='center';
 const left=alignment==='left'||alignment==='edge';
 const right=alignment==='right';
 const quickRows=options.pitch?6:4;
 const azimuth=layoutAzimuth(options,roof);
 const manualAzimuth=options.azimuthMode==='manual';
 const manualSpacing=options.spacingMode==='manual';
 const spacing=lightweight||options.pitch?undefined:tableSpacing(options,roof);
 const yaw=(options.roofYaw??0)*180/Math.PI;
 const directions=[['180',tx('南')],['90',tx('东')],['270',tx('西')],['0',tx('北')]] as const;
 const edges=Array.from({length:roof.outline?.length??4},(_,index)=>({
  index,value:`edge:${index}`,degrees:normalizeAzimuth(roofEdgeAzimuth(roof,index)-yaw),
  label:tx('边 {0}',index<26?String.fromCharCode(65+index):String(index+1)),
 }));
 const distance=(degrees:number)=>Math.abs(normalizeAzimuth(degrees-azimuth+180)-180);
 const activeEdge=resolvedRoofEdge(options,roof);
 const direction=options.azimuth===undefined
  ? activeEdge!==undefined?`edge:${activeEdge}`:'legacy'
  : directions.find(([value])=>distance(Number(value))<1e-6)?.[0]??'legacy';
 const setDirection=(value:string)=>{
  const edgeDirection=edges.find(edge=>edge.value===value);
  if(edgeDirection){
   onChange({...options,roofEdge:edgeDirection.index,azimuth:undefined,azimuthMode:undefined});
  }else if(directions.some(([cardinal])=>cardinal===value)){
   onChange({...options,roofEdge:undefined,azimuth:Number(value),azimuthMode:'auto'});
  }
 };
 const setAzimuthMode=()=>{
  if(manualAzimuth){
   const choices=[...directions.map(([value])=>({value,degrees:Number(value)})),...edges];
   setDirection(choices.reduce((a,b)=>distance(a.degrees)<=distance(b.degrees)?a:b).value);
  }else onChange({...options,roofEdge:undefined,azimuth,azimuthMode:'manual'});
 };
 const numeric=(key:'tilt'|'maxColumns'|'gap'|'rowGap'|'tableRows'|'frontHeight',label:string,icon:string,unit:string,min:number,max:number,step:number,value:number)=>
  <NumberProperty icon={icon} label={label} textLabel={label} unit={unit} min={min} max={max} step={step} value={value} onChange={n=>{if(step!==1||Number.isInteger(n))onChange({...options,[key]:n});}}/>;
 const orientation=<Field icon="panel-orientation" label={tx('组件朝向')}>
  <div className="seg-track edge-options" role="group" aria-label={tx('组件朝向')}><button type="button" className="seg-btn" aria-pressed={options.portrait} onClick={()=>{if(!options.portrait)onChange({...options,portrait:true});}}>{tx('垂直边 A')}</button><button type="button" className="seg-btn" aria-pressed={!options.portrait} onClick={()=>{if(options.portrait)onChange({...options,portrait:false});}}>{tx('平行边 A')}</button></div>
 </Field>;

 return <section className="auto-settings"><fieldset disabled={disabled}>
  <section className="layout-parameter-section">
   <div className="element-heading"><h2>{tx('阵列参数')}</h2></div>
   {!lightweight&&<>
    <Field icon="layout-connected-rows" label={tx('连排数量')}>
     {rows>quickRows?<output className="layout-unit-field">{tx('{0} 排',rows)}</output>:<div className="layout-row-segments seg-track" role="group" aria-label={tx('同一斜面连排数')}>
      {Array.from({length:quickRows},(_,i)=>i+1).map(n=><button type="button" className="seg-btn" key={n} aria-label={tx('{0} 排',n)} aria-pressed={rows===n} onClick={()=>onChange({...options,tableRows:n})}>{n}</button>)}
     </div>}
    </Field>
    {!lightweight&&options.pitch?.kind==='gable'&&!!options.pitch.spans?.length&&options.pitch.spans.length>1&&<Field icon="layout-limit" label={tx('各跨连排数量')}>
     <div className="span-rows-grid" role="group" aria-label={tx('各跨连排数量')}>
      {gableSpans(roof,options.pitch).map((span,index)=>{
       const value=options.spanTableRows?.[index]??0;
       return <label key={index} title={`${tx('第 {0} 跨',index+1)} · ${(span.end-span.start).toFixed(1)} m`}>
        <span>{tx('跨 {0}',index+1)}</span>
        <select aria-label={tx('第 {0} 跨连排数量',index+1)} value={value} onChange={e=>{
         const current=options.spanTableRows??[];const next=Array.from({length:Math.max(index+1,current.length)},(_,i)=>current[i]??0);
         next[index]=Number(e.target.value);onChange({...options,spanTableRows:next});
        }}>
         <option value={0}>{tx('同全局')}</option>
         {Array.from({length:6},(_,i)=>i+1).map(n=><option key={n} value={n}>{tx('{0} 排',n)}</option>)}
        </select>
       </label>;})}
     </div>
    </Field>}
    {!lightweight&&options.pitch?.kind==='gable'&&!!options.pitch.spans?.length&&<Field icon="layout-limit" label={tx('各坡面设置')}>
     <div className="span-rows-grid slope-settings-grid" role="group" aria-label={tx('各坡面设置')}>
      {gableSpans(roof,options.pitch).flatMap((span,spanIndex)=>([0,1] as const).map(side=>{
       const idx=spanIndex*2+side,label=`${tx('跨 {0}',spanIndex+1)} ${side===0?tx('下坡'):tx('上坡')}`;
       const row=options.sideTableRows?.[idx]??0,start=options.sideStarts?.[idx];
       const eave=options.sideEaveRows?.[idx]??0,ridge=options.sideRidgeRows?.[idx]??0;
       const pick=(field:'sideTableRows'|'sideEaveRows'|'sideRidgeRows',v:number)=>{
        const current=options[field]??[];const next=Array.from({length:Math.max(idx+1,current.length)},(_,i)=>current[i]??0);next[idx]=v;onChange({...options,[field]:next});
       };
       const select=(value:number,onPick:(v:number)=>void,title:string)=><select title={title} aria-label={title} value={value} disabled={disabled} onChange={e=>onPick(Number(e.target.value))}>
        <option value={0}>{hasVentilator?tx('同坡面'):tx('同跨/全局')}</option>
        {Array.from({length:6},(_,i)=>i+1).map(n=><option key={n} value={n}>{tx('{0} 排',n)}</option>)}
       </select>;
       return <div className={'slope-setting-row'+(hasVentilator?' has-ventilator':'')} key={idx} title={`${label} · ${(span.end-span.start).toFixed(1)} m`}>
        <span className="slope-setting-label">{label}</span>
        {hasVentilator?<>
         <span className="slope-segment-label" title={tx('气楼下方、靠近坡底的一段')}>{tx('坡底')}</span>
         {select(eave,v=>pick('sideEaveRows',v),`${label}${tx('气楼下方连排数量')}`)}
         <span className="slope-segment-label" title={tx('气楼上方、靠近屋脊的一段')}>{tx('屋脊')}</span>
         {select(ridge,v=>pick('sideRidgeRows',v),`${label}${tx('气楼上方连排数量')}`)}
        </>:select(row,v=>pick('sideTableRows',v),`${label}${tx('连排数量')}`)}
        {start!=null&&start!==undefined
         ?<button type="button" className="slope-start-value" disabled={disabled} title={`${tx('坡面起点')}: ${start.toFixed(2)} m`} aria-label={`${label}${tx('清除起点')}`} onClick={()=>onClearSlopeStart?.(idx)}>{start.toFixed(1)}</button>
         :<button type="button" className={`slope-start-btn ${slopePick?.side===idx?'active':''}`} disabled={disabled} title={tx('在画布上点选该坡面的排布起点')} aria-label={`${label}${tx('设置起点')}`} onClick={()=>onPickSlopeStart?.(idx)}><Icon name="target"/></button>}
       </div>;
      }))}
     </div>
     {slopePick&&<p className="slope-pick-hint">{tx('请在 2D 画布上点击坡面，设定该坡面的组件起始位置')}</p>}
    </Field>}
    {numeric('maxColumns',tx('每排最多'), 'layout-row-cap',tx('块'),1,100,1,options.maxColumns)}
    {!options.pitch&&numeric('tilt',tx('组件倾角'),'slope','°',0,60,.1,options.tilt)}
   </>}
   {lightweight||options.pitch?orientation:<Field icon="module-direction" label={tx('组件朝向')} mode={<ModeSwitch checked={manualAzimuth} label={tx('组件朝向手动模式')} onToggle={setAzimuthMode}/>}>
    {manualAzimuth?<div className="layout-inline-number"><div className="property-row"><AngleInput key={roofId} label={tx('方位角')} value={azimuth} onCommit={n=>onChange({...options,azimuth:normalizeAzimuth(n)})}/><small>°</small></div></div>
      :<select className="layout-direction-select" aria-label={tx('自动朝向')} value={direction} onChange={e=>setDirection(e.target.value)}>
        {direction==='legacy'&&<option value="legacy">{tx('原布置方向')}</option>}
        <optgroup label={tx('地理方向')}>{directions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</optgroup>
        <optgroup label={tx('沿屋面边')}>{edges.map(({value,label})=><option key={value} value={value}>{label}</option>)}</optgroup>
       </select>}
   </Field>}
   {spacing&&<Field icon="gap-y" label={tx('前后净距')} mode={<ModeSwitch checked={manualSpacing} label={tx('前后净距手动模式')} onToggle={()=>onChange({...options,spacingMode:manualSpacing?'solar':'manual',rowGap:manualSpacing?0:Math.min(100,Number(spacing.actual.toFixed(2)))})}/>}>
    {manualSpacing?<div className="layout-inline-number">{numeric('rowGap',tx('手动净距'),'gap-y','m',0,100,.1,options.rowGap??0)}</div>
      :<output className="layout-unit-field">{spacing.actual.toFixed(2)}<small>m</small></output>}
   </Field>}
   {options.pitch&&!lightweight&&numeric('rowGap',tx('前后组间距'),'gap-y','m',0,100,.1,options.rowGap??0)}
   {numeric('gap',lightweight?tx('检修通道'):tx('左右间距'),'gap-x','m',0,20,.1,options.gap)}
  </section>
  <details className="layout-more-settings" ref={more}>
   <summary>{tx('更多布置设置')}</summary>
   {!lightweight&&numeric('tableRows',tx('最大排数'),'layout-connected-rows',tx('排'),1,options.pitch?6:MAX_FLAT_TABLE_ROWS,1,rows)}
   {options.pitch?<>
    <NumberProperty icon="layout-perimeter" label={tx('坡度方向间距')} textLabel={tx('坡度方向间距')} min={0} max={20} value={edge} onChange={onEdge}/>
    <NumberProperty icon="layout-perimeter" label={tx('屋脊方向间距')} textLabel={tx('屋脊方向间距')} min={0} max={20} value={ridgeDirectionEdge} onChange={onRidgeDirectionEdge}/>
    <NumberProperty icon="layout-ridge" label={options.pitch.kind==='gable'?tx('屋脊间距'):tx('高侧间距')} textLabel={options.pitch.kind==='gable'?tx('屋脊间距'):tx('高侧间距')} min={0} max={20} value={ridgeEdge} onChange={onRidgeEdge}/>
   </>:<NumberProperty icon="layout-perimeter" label={tx('屋面四周间距')} textLabel={tx('屋面四周间距')} min={0} max={20} value={edge} onChange={onEdge}/>}
   {onResetEdges&&<button type="button" className="layout-setback-reset" onClick={onResetEdges}>{tx('恢复项目默认边距')}</button>}
   <NumberProperty icon="shadow-zones" label={tx('阴影遮挡容忍')} textLabel={tx('阴影遮挡容忍')} unit="%" min={0} max={70} step={5}
    hint={tx('单个组件被遮挡超过该比例才避让；0 表示完全避让。')}
    value={Math.round((options.shadowTolerance??0)*100)} onChange={n=>onChange({...options,shadowTolerance:n/100})}/>
   {(options.pitch?.kind==='gable'||!options.pitch&&!lightweight)&&<Field icon="layout-alignment" label={tx('布置对齐')}>
     <div className="seg-track edge-options" role="group" aria-label={tx('布置对齐')}>
      <button type="button" className="seg-btn" aria-pressed={centered} onClick={()=>{if(!centered)onChange({...options,alignment:'center'});}}>{tx('居中')}</button>
      <button type="button" className="seg-btn" aria-pressed={left} onClick={()=>{if(!left)onChange({...options,alignment:'left'});}}>{tx('靠左')}</button>
      <button type="button" className="seg-btn" aria-pressed={right} onClick={()=>{if(!right)onChange({...options,alignment:'right'});}}>{tx('靠右')}</button>
     </div>

    </Field>}
   {!options.pitch&&!lightweight&&<>
    {numeric('frontHeight',tx('组件前沿高度'),'front-height','m',.2,10,.05,options.frontHeight??DEFAULT_FRONT_HEIGHT)}
    {limitSettings}
   </>}
   {extraSettings}
  </details>
 </fieldset></section>;
}
