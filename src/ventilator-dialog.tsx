import { useEffect, useRef, useState } from 'react';
import { NumericInput } from './numeric-input';
import { tx } from './i18n';
import { validVentilator, type RoofVentilator } from './roof-ventilator';

type Props = {
  ventilator: RoofVentilator;
  editing?: boolean;
  roofPercent: number;
  onConfirm: (v: RoofVentilator) => void;
  onCancel: () => void;
};

/** Parameter dialog shown after defining a ventilator ridge by two points on the drawing. */
export function VentilatorDialog({ ventilator: initial, editing = false, roofPercent, onConfirm, onCancel }: Props) {
  const [v, setV] = useState<RoofVentilator>(() => ({ ...initial, a: { ...initial.a }, b: { ...initial.b } }));
  const [nameDraft, setNameDraft] = useState(initial.name);
  const latest = useRef(onCancel);
  latest.current = onCancel;
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); latest.current(); } };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, []);

  const patch = (p: Partial<RoofVentilator>) => setV(prev => ({ ...prev, ...p }));
  const setWidth = (side: 'widthLeft' | 'widthRight', n: number) => {
    if (!Number.isFinite(n) || n < 0.2 || n > 20) return;
    setV(prev => ({
      ...prev,
      [side]: n,
      ...(prev.linked ? { [side === 'widthLeft' ? 'widthRight' : 'widthLeft']: n } : {}),
    }));
  };
  const length = Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z);
  const valid = validVentilator({ ...v, name: nameDraft }) && nameDraft.trim().length > 0;

  return <div className="project-dialog-backdrop" onPointerDown={e => { if (e.target === e.currentTarget) onCancel(); }}>
    <section className="project-dialog ventilator-dialog" role="dialog" aria-modal="true" aria-labelledby="ventilator-title">
      <h2 id="ventilator-title">{editing ? tx('编辑屋面气楼') : tx('生成屋面气楼')}</h2>
      <p className="ventilator-hint">{tx('沿屋脊两点已确定气楼中心线，长度 {0} m。设置两侧宽度、高度与顶面选项。', length.toFixed(2))}</p>
      <label className="ventilator-field"><span>{tx('名称')}</span><input aria-label={tx('气楼名称')} value={nameDraft} onChange={e => setNameDraft(e.target.value)} /></label>
      <div className="ventilator-field">
        <label className="ventilator-check"><input type="checkbox" aria-label={tx('两侧宽度联动')} checked={v.linked} onChange={e => patch({ linked: e.target.checked, ...(e.target.checked ? { widthRight: v.widthLeft } : {}) })} /><span>{tx('两侧宽度联动')}</span></label>
      </div>
      <div className="ventilator-row">
        <label className="ventilator-field"><span>{tx('左侧宽度 m')}</span><NumericInput aria-label={tx('气楼左侧宽度 m')} min="0.2" max="20" step="0.1" value={v.widthLeft} onChange={e => setWidth('widthLeft', Number(e.target.value))} /></label>
        <label className="ventilator-field"><span>{tx('右侧宽度 m')}</span><NumericInput aria-label={tx('气楼右侧宽度 m')} min="0.2" max="20" step="0.1" disabled={v.linked} value={v.widthRight} onChange={e => setWidth('widthRight', Number(e.target.value))} /></label>
      </div>
      <label className="ventilator-field"><span>{tx('高度 m（屋脊至气楼屋脊）')}</span><NumericInput aria-label={tx('气楼高度 m')} min="0.2" max="20" step="0.1" value={v.height} onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0.2 && n <= 20) patch({ height: n }); }} /></label>
      <div className="ventilator-field">
        <label className="ventilator-check"><input type="checkbox" aria-label={tx('坡度同屋面')} checked={v.followRoof} onChange={e => patch({ followRoof: e.target.checked })} /><span>{tx('坡度同屋面')}（{roofPercent}%）</span></label>
      </div>
      {!v.followRoof && <label className="ventilator-field"><span>{tx('顶面坡度 %')}</span><NumericInput aria-label={tx('气楼顶面坡度 %')} min="0" max="60" step="0.5" value={v.slope} onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0 && n <= 60) patch({ slope: n }); }} /></label>}
      <div className="ventilator-field">
        <label className="ventilator-check"><input type="checkbox" aria-label={tx('顶面布置光伏板')} checked={v.panels} onChange={e => patch({ panels: e.target.checked })} /><span>{tx('顶面布置光伏板（沿气楼屋脊）')}</span></label>
      </div>
      <div className="ventilator-actions">
        <button onClick={onCancel}>{tx('取消')}</button>
        <button className="primary" disabled={!valid} autoFocus onClick={() => valid && onConfirm({ ...v, name: nameDraft.trim() })}>{editing ? tx('保存') : tx('生成')}</button>
      </div>
    </section>
  </div>;
}
