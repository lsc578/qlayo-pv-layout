import { describe, expect, it } from 'vitest';
import {
  newVentilator, validVentilator, ventilatorAxes, ventilatorCenter, ventilatorSlope,
  ventilatorRidgeHeight, ventilatorOutline, ventilatorRect, ventilatorObstacle,
  ventilatorTopArrays, ventilatorKeepouts, ventilatorBodies,
} from './roof-ventilator';
import { defaultPitch, type RoofPitch } from './pitched-roof';
import { defaultModule, type Obstacle } from './domain';

const roof = { width: 30, depth: 20 };
const gable: RoofPitch = { kind: 'gable', axis: 'z', high: -1, percent: 15, eave: 8 };

describe('roof ventilator model', () => {
  it('creates a valid default ventilator and validates edge cases', () => {
    const v = newVentilator({ x: -5, z: 0 }, { x: 5, z: 0 });
    expect(validVentilator(v)).toBe(true);
    expect(v.linked).toBe(true);
    expect(v.followRoof).toBe(true);
    expect(v.panels).toBe(false);
    expect(validVentilator({ ...v, widthLeft: 0 })).toBe(false);
    expect(validVentilator({ ...v, a: { x: 0, z: 0 }, b: { x: 0.1, z: 0 } })).toBe(false);
    expect(validVentilator({ ...v, height: 21 })).toBe(false);
  });

  it('computes ridge axes, midpoint and length', () => {
    const v = newVentilator({ x: -4, z: -3 }, { x: 4, z: 3 }); // direction (8,6) => unit (0.8,0.6)
    const ax = ventilatorAxes(v);
    expect(ax.length).toBeCloseTo(10, 6);
    expect(ax.ux).toBeCloseTo(0.8, 6);
    expect(ax.uz).toBeCloseTo(0.6, 6);
    expect(ax.nx).toBeCloseTo(-0.6, 6);
    expect(ax.nz).toBeCloseTo(0.8, 6);
    expect(ventilatorCenter(v)).toEqual({ x: 0, z: 0 });
  });

  it('follows the host roof slope and spans when requested', () => {
    const v = newVentilator({ x: -5, z: 0 }, { x: 5, z: 0 });
    expect(ventilatorSlope(v, gable, roof)).toBe(15);
    expect(ventilatorSlope({ ...v, followRoof: false, slope: 8 }, gable, roof)).toBe(8);
    expect(ventilatorSlope(v, defaultPitch)).toBe(15);
    expect(ventilatorSlope(v)).toBe(10);
  });

  it('places the ridge one height above the roof surface at the ridge', () => {
    const v = newVentilator({ x: -5, z: 0 }, { x: 5, z: 0 });
    v.height = 2;
    const h = ventilatorRidgeHeight(v, gable, roof);
    // gable axis z, ridge at z=0, half-span = depth/2 = 10 -> 8-3.5+10*0.15 = 6, +2 = 8
    expect(h).toBeCloseTo(8 - 3.5 + 10 * 15 / 100 + 2, 6);
  });

  it('produces a footprint outline of correct length and unequal widths', () => {
    const v = newVentilator({ x: -5, z: 0 }, { x: 5, z: 0 });
    v.widthLeft = 2; v.widthRight = 1; v.linked = false;
    const poly = ventilatorOutline(v);
    expect(poly).toHaveLength(4);
    // x extent along ridge is [-5,5]
    expect(Math.min(...poly.map(p => p.x))).toBeCloseTo(-5, 6);
    expect(Math.max(...poly.map(p => p.x))).toBeCloseTo(5, 6);
    // z extent is +widthLeft (left, +n when ridge along +x) and -widthRight
    expect(Math.max(...poly.map(p => p.z))).toBeCloseTo(2, 6);
    expect(Math.min(...poly.map(p => p.z))).toBeCloseTo(-1, 6);
    const rect = ventilatorRect(v);
    expect(rect.width).toBeCloseTo(10, 6);
    expect(rect.depth).toBeCloseTo(3, 6);
  });

  it('derives a draped shadow/occupancy obstacle with the correct height', () => {
    const v = newVentilator({ x: -5, z: 0 }, { x: 5, z: 0 });
    v.height = 2.5;
    const body = ventilatorObstacle(v);
    expect(body.kind).toBe('obstacle');
    expect(body.height).toBe(2.5);
    expect(body.outline).toHaveLength(4);
    const ko = ventilatorObstacle(v, { keepout: true });
    expect(ko.kind).toBe('keepout');
    expect(ko.height).toBe(0);
    expect(ventilatorBodies([v])).toHaveLength(1);
    expect(ventilatorKeepouts([v])[0].kind).toBe('keepout');
  });

  it('emits no top arrays when panels are off', () => {
    const v = newVentilator({ x: -5, z: 0 }, { x: 5, z: 0 });
    expect(ventilatorTopArrays(v, gable, roof)).toEqual([]);
  });

  it('emits two top-panel arrays with opposite down-slope gradients when panels are on', () => {
    const v = newVentilator({ x: -5, z: 0 }, { x: 5, z: 0 });
    v.panels = true; v.widthLeft = 3; v.widthRight = 3; v.followRoof = false; v.slope = 10;
    const arrays = ventilatorTopArrays(v, gable, roof, defaultModule);
    expect(arrays).toHaveLength(2);
    const [left, right] = arrays;
    // Ridge along +x => left normal +z. Left slope descends toward +z (sz negative).
    expect(left.surface!.sz).toBeCloseTo(-0.1, 6);
    expect(right.surface!.sz).toBeCloseTo(0.1, 6);
    expect(left.surface!.sx).toBe(0);
    // yaw = rad(180-azimuth) aligns local X with ridge(+x) => azimuth 180
    expect(left.azimuth).toBeCloseTo(180, 6);
    expect(right.azimuth).toBeCloseTo(180, 6);
    expect(left.rows).toBeGreaterThan(0);
    expect(left.columns).toBeGreaterThan(0);
    // Both arrays sit above the roof ridge.
    expect(left.surface!.height).toBeGreaterThan(0);
  });

  it('rotates panel azimuth with a diagonal ridge', () => {
    const v = newVentilator({ x: -4, z: -3 }, { x: 4, z: 3 }); // ridge dir (0.8,0.6)
    v.panels = true; v.widthLeft = 3; v.widthRight = 3;
    const arrays = ventilatorTopArrays(v, gable, roof, defaultModule);
    expect(arrays).toHaveLength(2);
    // yawLocal = atan2(-0.6,0.8) = -36.87° => azimuth = 180 + 36.87 = 216.87°
    expect(arrays[0].azimuth).toBeCloseTo(216.8699, 3);
    // panel local X is aligned with the ridge, so along-ridge gradient sx = 0;
    // local Z is the left normal n=(-0.6,0.8), left slope descends => sz = -slope
    expect(arrays[0].surface!.sx).toBeCloseTo(0, 6);
    expect(arrays[0].surface!.sz).toBeCloseTo(-0.15, 6);
  });
});
