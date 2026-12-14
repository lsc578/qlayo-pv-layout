import { useState, type ReactNode } from 'react';
import { Icon } from './workbench-ui';
import { NumberProperty } from './number-property';
import { tx } from './i18n';
import type { ModuleSpec } from './domain';
import type { RoofDesign } from './roof-project';
import {
  DEFAULT_VENTILATOR_GROUP_GAP, DEFAULT_VENTILATOR_OVERHANG, DEFAULT_VENTILATOR_RIDGE_EDGE,
  DEFAULT_VENTILATOR_ROW_GAP, type RoofVentilator,
} from './roof-ventilator';

type Props = {
  roof: RoofDesign;
  module: ModuleSpec;
  disabled: boolean;
  /** Patch one ventilator's top-panel layout; the parent persists and recomputes arrays. */
  onPatch: (id: string, patch: Partial<RoofVentilator>) => void;
};

function Field({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return <div className="layout-field">
    <span className="layout-field-label"><Icon name={icon} /><span>{label}</span></span>
    <div className="layout-mode-value">{children}</div>
  </div>;
}

/**
 * Top-panel layout controls for roof ventilators, mounted at the bottom of the
 * layout inspector. One ventilator is selected at a time via a drop-down so the
 * fields stay identical to the roof layout controls (max per row, orientation,
 * front-back group gap, lateral gap) plus the ventilator-specific ridge setback
 * and non-ridge cantilever.
 */
export function VentilatorLayoutPanel({ roof, module, disabled, onPatch }: Props) {
  const vents = roof.ventilators ?? [];
  const [pickedId, setPickedId] = useState<string | undefined>(undefined);
  const vent = vents.find(v => v.id === pickedId) ?? vents[0];
  if (!vent) return null;

  const patch = (p: Partial<RoofVentilator>) => onPatch(vent.id, p);
  const portrait = vent.panelPortrait ?? true;
  const seam = module.gap;
  const across = portrait ? module.width : module.length;
  const endInset = 0.15;
  const length = Math.hypot(vent.b.x - vent.a.x, vent.b.z - vent.a.z);
  const maxColumns = Math.max(1, Math.floor((length - endInset * 2) / (across + seam)));

  return <section className="auto-settings ventilator-layout-panel" aria-label={tx('气楼顶面布置')}>
    <div className="layout-parameter-section">
      <div className="element-heading"><h2>{tx('气楼顶面布置')}</h2></div>
      <label className="layout-field workbench-select-row">
        <span className="layout-field-label"><Icon name="annex" /><span>{tx('气楼')}</span></span>
        <select aria-label={tx('选择气楼')} value={vent.id} disabled={disabled} onChange={e => setPickedId(e.target.value)}>
          {vents.map((v, index) => <option key={v.id} value={v.id}>{v.name || tx('气楼 {0}', index + 1)}</option>)}
        </select>
      </label>
      <label className="ventilator-check layout-field-label" title={tx('顶面布置光伏板（沿气楼屋脊）')}>
        <input type="checkbox" aria-label={tx('顶面布置光伏板')} checked={vent.panels} disabled={disabled} onChange={e => patch({ panels: e.target.checked })} />
        <span>{tx('顶面布置光伏板（沿气楼屋脊）')}</span>
      </label>
      {vent.panels && <>
        <p className="ventilator-hint ventilator-top-hint">{tx('顶面排布与屋面一致：每坡沿屋脊可放约 {0} 块，按每排最多分组、两坡独立排板。', maxColumns)}</p>
        <Field icon="panel-orientation" label={tx('组件朝向')}>
          <div className="seg-track edge-options" role="group" aria-label={tx('顶面组件朝向')}>
            <button type="button" className="seg-btn" aria-pressed={portrait} disabled={disabled} onClick={() => { if (!portrait) patch({ panelPortrait: true }); }}>{tx('垂直边 A')}</button>
            <button type="button" className="seg-btn" aria-pressed={!portrait} disabled={disabled} onClick={() => { if (portrait) patch({ panelPortrait: false }); }}>{tx('平行边 A')}</button>
          </div>
        </Field>
        <NumberProperty icon="layout-row-cap" label={tx('每排最多（0=一组）')} textLabel={tx('每排最多（0=一组）')} unit={tx('块')} min={0} max={100} step={1} value={vent.panelMaxColumns ?? 0} disabled={disabled} onChange={n => patch({ panelMaxColumns: n })} />
        <NumberProperty icon="gap-y" label={tx('前后组间距')} textLabel={tx('前后组间距')} unit="m" min={0} max={100} step={0.05} value={vent.panelRowGap ?? DEFAULT_VENTILATOR_ROW_GAP} disabled={disabled} onChange={n => patch({ panelRowGap: n })} />
        <NumberProperty icon="gap-x" label={tx('左右间距（组间）')} textLabel={tx('左右间距（组间）')} unit="m" min={0} max={20} step={0.1} value={vent.panelGap ?? DEFAULT_VENTILATOR_GROUP_GAP} disabled={disabled} onChange={n => patch({ panelGap: n })} />
        <NumberProperty icon="layout-ridge" label={tx('屋脊间距')} textLabel={tx('屋脊间距')} unit="m" min={0} max={20} step={0.05} value={vent.panelRidgeEdge ?? DEFAULT_VENTILATOR_RIDGE_EDGE} disabled={disabled} onChange={n => patch({ panelRidgeEdge: n })} />
        <NumberProperty icon="layout-perimeter" label={tx('非屋脊方向悬挑')} textLabel={tx('非屋脊方向悬挑')} unit="m" min={0} max={1} step={0.05} value={vent.panelOverhang ?? DEFAULT_VENTILATOR_OVERHANG} disabled={disabled} onChange={n => patch({ panelOverhang: n })} />
      </>}
    </div>
  </section>;
}
