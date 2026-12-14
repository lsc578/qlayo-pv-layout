import { describe, expect, it } from 'vitest';
import { newRoof, effectiveObstacles, sceneData, totals, worldVentilator } from './roof-project';
import { newVentilator, ventilatorTopArrays } from './roof-ventilator';
import { roofShadowZones } from './roof-shadows';
import { winterRays } from './solar';
import { layoutRoof } from './roof-canopy-layout';
import { defaultPitch, equalGableSpans, type RoofPitch } from './pitched-roof';
import { defaultModule, type PVArray } from './domain';

const gable = (): RoofPitch => ({ kind: 'gable', axis: 'z', high: -1, percent: 15, eave: 8, spans: equalGableSpans({ width: 30, depth: 40 }, 'z', 2, 15) });

describe('roof ventilator integration', () => {
  it('adds ventilator bodies to the effective obstacle list', () => {
    const r = newRoof('test');
    r.pitch = gable();
    r.roof = { width: 30, depth: 40 };
    r.obstacles = [];
    const v = newVentilator({ x: -6, z: 0 }, { x: 6, z: 0 });
    expect(effectiveObstacles(r)).toHaveLength(0);
    r.ventilators = [v];
    expect(effectiveObstacles(r)).toHaveLength(1);
    expect(effectiveObstacles(r)[0].id).toBe(v.id);
    expect(effectiveObstacles(r)[0].height).toBe(v.height);
  });

  it('produces a cast shadow zone for a ventilator on a pitched roof', () => {
    const r = newRoof('test');
    r.roof = { width: 30, depth: 40 };
    r.pitch = gable();
    r.wallHeight = 0;
    const v = newVentilator({ x: -6, z: 0 }, { x: 6, z: 0 });
    v.height = 3; v.widthLeft = 2; v.widthRight = 2;
    r.ventilators = [v];
    const rays = winterRays(35);
    const withVent = roofShadowZones(r, rays);
    const ventZone = withVent.find(z => z.id.includes(v.id));
    expect(ventZone).toBeDefined();
    expect(ventZone!.points.length).toBeGreaterThanOrEqual(3);
    // Removing the ventilator removes its shadow zone.
    r.ventilators = [];
    const without = roofShadowZones(r, rays);
    expect(without.some(z => z.id.includes(v.id))).toBe(false);
  });

  it('includes ventilator top panels in layout results when panels are enabled', () => {
    const r = newRoof('test');
    r.roof = { width: 30, depth: 40 };
    r.pitch = gable();
    r.moduleSpec = { ...defaultModule };
    const v = newVentilator({ x: -6, z: 0 }, { x: 6, z: 0 });
    v.panels = true; v.widthLeft = 3; v.widthRight = 3; v.followRoof = false; v.slope = 10;
    r.ventilators = [v];
    const tops = ventilatorTopArrays(v, r.pitch, r.roof, r.moduleSpec);
    expect(tops.length).toBe(2);
    const opts = {
      portrait: true, tilt: 20, edge: 0.5, gap: 1, rowGap: 0, maxColumns: 18,
      tableRows: 1, spacingMode: 'solar' as const, pitch: r.pitch, wallHeight: 0,
      roofYaw: 0, module: r.moduleSpec, removeIsolated: true,
    };
    const result = layoutRoof(r, opts, []);
    const topIds = tops.map(a => a.id);
    for (const id of topIds) expect(result.arrays.some((a: PVArray) => a.id === id)).toBe(true);
  });

  it('does not duplicate ventilator top panels in scene data or totals', () => {
    const r = newRoof('test');
    r.roof = { width: 30, depth: 40 };
    r.pitch = gable();
    r.moduleSpec = { ...defaultModule };
    const v = newVentilator({ x: -6, z: 0 }, { x: 6, z: 0 });
    v.panels = true; v.widthLeft = 3; v.widthRight = 3; v.followRoof = false; v.slope = 10;
    r.ventilators = [v];
    const tops = ventilatorTopArrays(v, r.pitch, r.roof, r.moduleSpec);
    r.arrays = tops;
    const data = sceneData([r]);
    for (const top of tops) {
      expect(data.arrays.filter(a => a.id.endsWith(`/${top.id}`))).toHaveLength(1);
    }
    expect(totals([r]).count).toBe(tops.reduce((n, a) => n + a.rows * a.columns, 0));
  });

  it('transforms ventilator ridge into world space with roof rotation', () => {
    const r = newRoof('test');
    r.roof = { width: 30, depth: 40 };
    r.pitch = gable();
    r.x = 100; r.z = -50; r.yaw = Math.PI / 6;
    const v = newVentilator({ x: -5, z: 0 }, { x: 5, z: 0 });
    const w = worldVentilator(v, r);
    expect(w.a.x).toBeCloseTo(100 + (-5 * Math.cos(r.yaw)), 6);
    expect(w.topHeight).toBeGreaterThan(0);
    expect(w.topA[1]).toBeCloseTo(w.topHeight, 6);
    expect(w.baseAL[1]).toBeLessThan(w.eaveAL[1]);
    expect(w.baseAR[1]).toBeLessThan(w.eaveAR[1]);
    expect(w.baseBL[1]).toBeLessThan(w.eaveBL[1]);
    expect(w.baseBR[1]).toBeLessThan(w.eaveBR[1]);
    expect(Number.isFinite(w.nx) && Number.isFinite(w.nz)).toBe(true);
  });

  it('does not crash with a flat-roof ventilator created before roof type changes', () => {
    const r = newRoof('test');
    const v = newVentilator({ x: -3, z: 0 }, { x: 3, z: 0 });
    r.ventilators = [v];
    const w = worldVentilator(v, r);
    expect(Number.isFinite(w.topHeight)).toBe(true);
    expect(w.baseAL[1]).toBeLessThan(w.eaveAL[1]);
    expect(effectiveObstacles(r)).toHaveLength(1);
  });
});
