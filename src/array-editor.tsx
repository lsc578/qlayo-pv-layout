import {useState} from 'react';
import {createPortal} from 'react-dom';
import {defaultModule,type PVArray} from './domain';
import {NumberProperty} from './number-property';
import {AngleInput} from './angle-input';
import {Icon} from './workbench-ui';
import {useDialog} from './use-dialog';
import {applyArrayEdit,validateArrayEdit} from './array-edit';
import {offsetArray} from './array-nudge';
import {projectDefaultModule,sameModule,type ModuleCatalogItem} from './module-library';
import {tx} from './i18n';
import './array-editor.css';

/** CAD-style parameter editor for one PV array. Changes are written to the project only on Apply. */
export function ArrayEditor({array,modules,onApply,onClose,onMove}:{
  array:PVArray;
  modules:ModuleCatalogItem[];
  onApply:(next:PVArray)=>void;
  onClose:()=>void;
  onMove?:(next:PVArray)=>void;
}){
 const [draft,setDraft]=useState<PVArray>(()=>({...array,module:array.module?{...array.module}:undefined}));
 const [error,setError]=useState('');
 const [offsetX,setOffsetX]=useState(0),[offsetZ,setOffsetZ]=useState(0);
 const moveByOffset=()=>{
  const moved=offsetArray(draft,offsetX,offsetZ);
  if(Math.abs(moved.x-draft.x)<1e-9&&Math.abs(moved.z-draft.z)<1e-9)return;
  setDraft(moved);setError('');
  onMove?.(moved);onClose();
 };
 useDialog('[aria-labelledby="array-editor-title"]',true,onClose);
 const set=(patch:Partial<PVArray>)=>{setDraft(d=>({...d,...patch}));setError('');};
 const spec=draft.module??array.module??defaultModule;
 const available=modules.filter(item=>!array.hostObstacleId||item.spec.kind!=='lightweight');
 const moduleItem=available.find(item=>sameModule(item.spec,spec))??projectDefaultModule(available,false);
 const setModule=(item:ModuleCatalogItem)=>set({module:{...item.spec}});
 const setGap=(gap:number)=>set({module:{...spec,gap}});
 const submit=(event:React.FormEvent)=>{
  event.preventDefault();
  const next=applyArrayEdit(draft,{}),problem=validateArrayEdit(next);
  if(problem){setError(problem);return;}
  onApply(next);
 };
 return createPortal(<div className="project-dialog-backdrop array-editor-backdrop" onPointerDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <form className="project-dialog array-editor" aria-labelledby="array-editor-title" onSubmit={submit}>
   <header className="array-editor-head">
    <h2 id="array-editor-title">{tx('编辑阵列 · {0}',array.name)}</h2>
    <button type="button" className="icon-button" data-dialog-initial-focus aria-label={tx('关闭')} onClick={onClose}><Icon name="close"/></button>
   </header>
   <div className="array-editor-body">
    <label className="array-editor-field"><span>{tx('名称')}</span><input data-1p-ignore="true" aria-label={tx('阵列名称')} maxLength={80} value={draft.name} onChange={e=>set({name:e.target.value})}/></label>
    <label className="array-editor-field"><span>{tx('组件型号')}</span>
     <select aria-label={tx('组件型号')} value={moduleItem?.id??''} onChange={e=>{const item=available.find(i=>i.id===e.target.value);if(item)setModule(item);}}>
      {!moduleItem&&<option value="" disabled>{tx('请选择组件')}</option>}
      {available.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
     </select>
    </label>
    <fieldset className="array-editor-group"><legend>{tx('阵列排布')}</legend>
     <div className="array-editor-grid">
      <NumberProperty label={tx('行数')} textLabel={tx('行数')} icon="layout-connected-rows" value={draft.rows} min={1} max={100} step={1} onChange={v=>set({rows:Math.round(v)})}/>
      <NumberProperty label={tx('列数')} textLabel={tx('列数')} icon="layout-row-cap" value={draft.columns} min={1} max={100} step={1} onChange={v=>set({columns:Math.round(v)})}/>
      <NumberProperty label={tx('横向拼缝')} textLabel={tx('横向拼缝')} icon="gap-x" value={spec.gap} min={0} max={2} step={0.01} onChange={setGap}/>
      <NumberProperty label={tx('纵向净距')} textLabel={tx('纵向净距')} icon="gap-y" value={draft.rowGap??1} min={0} max={20} step={0.05} disabled={!!draft.surface||!!draft.connectedRows} hint={draft.surface||draft.connectedRows?tx('连排或随坡阵列使用组件拼缝，行距由布置规则决定'):undefined} onChange={v=>set({rowGap:v})}/>
      <NumberProperty label={tx('组件倾角')} textLabel={tx('组件倾角')} icon="slope" unit="°" value={draft.tilt} min={0} max={60} step={1} disabled={!!draft.surface} hint={draft.surface?tx('随坡阵列的倾角由屋面坡度决定'):undefined} onChange={v=>set({tilt:v})}/>
      <label className="array-editor-field"><span>{tx('位置 X')}</span><span className="array-editor-angle"><AngleInput label={tx('位置 X')} value={draft.x} onCommit={v=>set({x:v})}/><small>m</small></span></label>
      <label className="array-editor-field"><span>{tx('位置 Z')}</span><span className="array-editor-angle"><AngleInput label={tx('位置 Z')} value={draft.z} onCommit={v=>set({z:v})}/><small>m</small></span></label>
     </div>
     <label className="array-editor-field array-editor-azimuth"><span>{tx('组件朝向')}</span><span className="array-editor-angle"><AngleInput label={tx('组件朝向')} value={draft.azimuth} onCommit={v=>set({azimuth:v})}/><small>°</small></span></label>
     <div className="array-editor-seg" role="group" aria-label={tx('组件方向')}>
      <button type="button" aria-pressed={draft.portrait} className={draft.portrait?'active':''} onClick={()=>set({portrait:true})}>{tx('竖放')}</button>
      <button type="button" aria-pressed={!draft.portrait} className={!draft.portrait?'active':''} onClick={()=>set({portrait:false})}>{tx('横放')}</button>
     </div>
    </fieldset>
    <fieldset className="array-editor-group"><legend>{tx('微移与补位')}</legend>
     <p className="array-editor-hint">{tx('点选阵列后可在画布上按住鼠标任意拖动，或用方向键按 5 厘米自由微调（Shift 一次 5 步）；也可在下方输入精确偏移。松手或移动后仅刷新该阵列所在坡面并自动补位。')}</p>
     <div className="array-editor-grid">
      <NumberProperty label={tx('X 偏移')} textLabel={tx('X 偏移')} icon="gap-x" unit="m" value={offsetX} min={-500} max={500} step={0.01} onChange={setOffsetX}/>
      <NumberProperty label={tx('Z 偏移')} textLabel={tx('Z 偏移')} icon="gap-y" unit="m" value={offsetZ} min={-500} max={500} step={0.01} onChange={setOffsetZ}/>
     </div>
     <div className="array-editor-seg">
      <button type="button" onClick={moveByOffset} disabled={!offsetX&&!offsetZ}>{tx('按偏移移动')}</button>
      <button type="button" onClick={()=>{const moved=applyArrayEdit(draft,{});onMove?.(moved);onClose();}} disabled={!onMove}>{tx('刷新本坡面并补位')}</button>
     </div>
    </fieldset>
    {error&&<p role="alert" className="array-editor-error">{error}</p>}
   </div>
   <footer className="array-editor-actions">
    <button type="button" onClick={onClose}>{tx('取消')}</button>
    <button type="submit" className="primary">{tx('应用')}</button>
   </footer>
  </form>
 </div>,document.body);
}
