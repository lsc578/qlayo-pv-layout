import { defaultModule, type ModuleSpec, type Obstacle, type PVArray, type Point, type Rect, rad } from './domain';
import { gableSpans, roofHeight, type RoofPitch } from './pitched-roof';
import type { Footprint } from './polygon';
import { tx } from './i18n';

/**
 * A roof ventilator (气楼) sits astride a gable ridge line: a raised, double-pitched
 * turret whose own ridge runs along (and above) the host roof ridge. Its footprint is
 * a keep-out on the host roof; it casts a shadow; its two top slopes may optionally
 * carry PV modules aligned to the ventilator ridge.
 *
 * All points are in roof-local metres. `a`→`b` is the ventilator ridge line. Widths
 * are measured perpendicular to that line on each side. `height` is the vertical
 * rise from the host roof surface at the ridge to the ventilator ridge. When
 * `followRoof` is true the top slope matches the host roof pitch; otherwise `slope`
 * (percent) is used.
 */
export type RoofVentilator = {
  id: string;
  name: string;
  a: Point;
  b: Point;
  /** Half-width on the left side of the ridge line (metres, horizontal projection). */
  widthLeft: number;
  /** Half-width on the right side of the ridge line. Equals widthLeft when linked. */
  widthRight: number;
  linked: boolean;
  /** Rise from host roof ridge surface to ventilator ridge, metres. */
  height: number;
  /** Top slope in percent; used when followRoof is false. */
  slope: number;
  followRoof: boolean;
  /** Whether the two top slopes carry PV modules. */
  panels: boolean;
  /** Max modules per row along the ridge on each top slope; 0/undefined = auto-fit. */
  panelMaxColumns?: number;
  /** Module orientation on the top slopes. true = portrait (long side down-slope), false = landscape (long side along the ridge). */
  panelPortrait?: boolean;
  /** Setback from the ventilator ridge before panels start, metres (屋脊间距). */
  panelRidgeEdge?: number;
  /** Front-back group spacing between down-slope rows, metres (前后组间距). */
  panelRowGap?: number;
  /** Left-right spacing between modules along the ridge, metres (左右间距). */
  panelGap?: number;
  /** Cantilever past the ventilator eave, perpendicular to the ridge (metres). */
  panelOverhang?: number;
};

export const DEFAULT_VENTILATOR_HEIGHT = 1.6;
export const DEFAULT_VENTILATOR_WIDTH = 1.5;
export const DEFAULT_VENTILATOR_SLOPE = 10;
/** Panels may cantilever 30 cm past the ventilator edge in the non-ridge direction. */
export const DEFAULT_VENTILATOR_OVERHANG = 0.3;
/** Roof-style defaults for top-panel layout (mirroring屋顶布置). */
export const DEFAULT_VENTILATOR_PANEL_MAX_COLUMNS = 0;
export const DEFAULT_VENTILATOR_RIDGE_EDGE = 0.15;
export const DEFAULT_VENTILATOR_ROW_GAP = 0;
/** Between-group lateral gap, mirroring the roof layout's default 左右间距. */
export const DEFAULT_VENTILATOR_GROUP_GAP = 1;

export function newVentilator(a: Point, b: Point, index = 1, name?: string): RoofVentilator {
  return {
    id: `vent-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    name: name ?? tx('气楼 {0}', index),
    a: { ...a }, b: { ...b },
    widthLeft: DEFAULT_VENTILATOR_WIDTH,
    widthRight: DEFAULT_VENTILATOR_WIDTH,
    linked: true,
    height: DEFAULT_VENTILATOR_HEIGHT,
    slope: DEFAULT_VENTILATOR_SLOPE,
    followRoof: true,
    panels: false,
  };
}

export function validVentilator(v: RoofVentilator): boolean {
  const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  return !!v && typeof v.id === 'string' && !!v.id && !v.id.includes('/') &&
    typeof v.name === 'string' &&
    !!v.a && !!v.b && [v.a.x, v.a.z, v.b.x, v.b.z].every(finite) &&
    Math.hypot(v.b.x - v.a.x, v.b.z - v.a.z) >= 0.5 &&
    [v.widthLeft, v.widthRight, v.height].every(finite) &&
    v.widthLeft >= 0.2 && v.widthLeft <= 20 &&
    v.widthRight >= 0.2 && v.widthRight <= 20 &&
    v.height >= 0.2 && v.height <= 20 &&
    finite(v.slope) && v.slope >= 0 && v.slope <= 60 &&
    typeof v.linked === 'boolean' && typeof v.followRoof === 'boolean' && typeof v.panels === 'boolean' &&
    (v.panelMaxColumns === undefined || (Number.isInteger(v.panelMaxColumns) && v.panelMaxColumns >= 0 && v.panelMaxColumns <= 100)) &&
    (v.panelPortrait === undefined || typeof v.panelPortrait === 'boolean') &&
    (v.panelRidgeEdge === undefined || (finite(v.panelRidgeEdge) && v.panelRidgeEdge >= 0 && v.panelRidgeEdge <= 20)) &&
    (v.panelRowGap === undefined || (finite(v.panelRowGap) && v.panelRowGap >= 0 && v.panelRowGap <= 100)) &&
    (v.panelGap === undefined || (finite(v.panelGap) && v.panelGap >= 0 && v.panelGap <= 20)) &&
    (v.panelOverhang === undefined || (finite(v.panelOverhang) && v.panelOverhang >= 0 && v.panelOverhang <= 1));
}

/** Unit vector along the ventilator ridge and its left-hand normal. */
export function ventilatorAxes(v: RoofVentilator): { ux: number; uz: number; nx: number; nz: number; length: number } {
  const dx = v.b.x - v.a.x, dz = v.b.z - v.a.z, length = Math.hypot(dx, dz) || 1;
  const ux = dx / length, uz = dz / length;
  // Left normal in roof-local x/z plane (90° counter-clockwise).
  return { ux, uz, nx: -uz, nz: ux, length };
}

/** Midpoint of the ventilator ridge. */
export function ventilatorCenter(v: RoofVentilator): Point {
  return { x: (v.a.x + v.b.x) / 2, z: (v.a.z + v.b.z) / 2 };
}

/**
 * Top-slope percent for the host pitch near the ridge. When following the roof the
 * ventilator slopes match the span its ridge falls in.
 */
export function ventilatorSlope(v: RoofVentilator, pitch?: RoofPitch, roof?: Footprint): number {
  if (!v.followRoof || !pitch) return v.slope;
  if (!roof) return pitch.percent;
  const c = ventilatorCenter(v);
  if (pitch.kind === 'single') return pitch.percent;
  const along = pitch.axis === 'x' ? c.x : c.z;
  const span = gableSpans(roof, pitch).find(s => along >= s.start - 1e-6 && along <= s.end + 1e-6);
  return span?.percent ?? pitch.percent;
}

/** Ridge (top) height of the ventilator above the roof datum, in roof-local metres. */
export function ventilatorRidgeHeight(v: RoofVentilator, pitch: RoofPitch | undefined, roof: Footprint): number {
  const c = ventilatorCenter(v);
  const base = pitch ? roofHeight(roof, pitch, c.x, c.z) : 0;
  return base + v.height;
}

/**
 * The footprint polygon of the ventilator on the host roof (roof-local metres),
 * counter-clockwise. Supports unequal left/right widths.
 */
export function ventilatorOutline(v: RoofVentilator): Point[] {
  const { ux, uz, nx, nz, length } = ventilatorAxes(v);
  const half = length / 2;
  const c = ventilatorCenter(v);
  const at = (s: number, n: number): Point => ({ x: c.x + ux * s + nx * n, z: c.z + uz * s + nz * n });
  return [
    at(-half, v.widthLeft), at(half, v.widthLeft),
    at(half, -v.widthRight), at(-half, -v.widthRight),
  ];
}

/** Bounding rectangle (roof-local) used for selection and canvas hit-testing. */
export function ventilatorRect(v: RoofVentilator): Rect {
  const { ux, uz, length } = ventilatorAxes(v);
  const c = ventilatorCenter(v);
  return {
    x: c.x, z: c.z,
    width: length,
    depth: v.widthLeft + v.widthRight,
    yaw: Math.atan2(uz, ux),
  };
}

/**
 * Derive an Obstacle representing the ventilator's solid body on the host roof,
 * for the existing shadow and occupancy (keep-out) machinery. `slopedObstacleHeights`
 * drapes its base over the roof; height is the rise to the ventilator ridge.
 */
export function ventilatorObstacle(v: RoofVentilator, options: { keepout?: boolean } = {}): Obstacle {
  const rect = ventilatorRect(v);
  const c = ventilatorCenter(v);
  const outline = ventilatorOutline(v).map(p => ({ x: p.x - c.x, z: p.z - c.z }));
  return {
    id: v.id,
    name: v.name,
    x: c.x, z: c.z, yaw: 0,
    width: rect.width, depth: rect.depth,
    outline,
    kind: options.keepout ? 'keepout' : 'obstacle',
    height: options.keepout ? 0 : v.height,
  };
}

/**
 * Derive top-panel arrays for the two slopes when `v.panels` is true. Each slope is
 * a flat plane whose `surface` gradient points down-slope; module columns run along
 * the ventilator ridge (three.js yaw aligns the array local X with the ridge).
 *
 * Parameters mirror the roof-layout controls:
 *  - `panelMaxColumns` (每排最多): modules per group along the ridge; 0 = one group.
 *  - `panelPortrait` (横竖): true = portrait (module long side down-slope), false = landscape.
 *  - `panelRidgeEdge` (屋脊间距): setback from the ventilator ridge down the slope.
 *  - `panelRowGap` (前后组间距): extra spacing between down-slope rows.
 *  - `panelGap` (左右间距): gap between neighbouring column groups along the ridge.
 * Within a group the module seam (`module.gap`) is used. Groups are emitted as
 * separate arrays so the roof's "每排最多" grouping is reproduced exactly.
 * On the eave side the array may cantilever `panelOverhang` (default 30 cm) past
 * the ventilator edge, perpendicular to the ridge.
 */
export function ventilatorTopArrays(
  v: RoofVentilator,
  pitch: RoofPitch | undefined,
  roof: Footprint,
  module: ModuleSpec = defaultModule,
): PVArray[] {
  if (!v.panels) return [];
  const { ux, uz, nx, nz, length } = ventilatorAxes(v);
  const c = ventilatorCenter(v);
  const ridgeHeight = ventilatorRidgeHeight(v, pitch, roof);
  const slope = ventilatorSlope(v, pitch, roof) / 100;
  // Choose azimuth so three.js yaw = rad(180 - azimuth) aligns local X with the ridge.
  const yawLocal = Math.atan2(-uz, ux);
  const azimuth = ((180 - yawLocal * 180 / Math.PI) % 360 + 360) % 360;
  const portrait = v.panelPortrait ?? true;
  const seam = module.gap;                             // 组内拼缝
  const groupGap = v.panelGap ?? DEFAULT_VENTILATOR_GROUP_GAP; // 左右间距 = 组间距
  const rowGap = v.panelRowGap ?? DEFAULT_VENTILATOR_ROW_GAP; // 前后组间距
  const ridgeEdge = v.panelRidgeEdge ?? DEFAULT_VENTILATOR_RIDGE_EDGE; // 屋脊间距
  const overhang = v.panelOverhang ?? DEFAULT_VENTILATOR_OVERHANG;     // 非屋脊悬挑
  const moduleAcross = portrait ? module.width : module.length; // 沿屋脊方向的组件宽
  const moduleDown = portrait ? module.length : module.width;   // 坡向方向的组件深
  const colStep = moduleAcross + seam;                 // 组内每列占宽
  const rowDepth = moduleDown + seam + rowGap;         // 坡向每排占深
  // Both ridge ends keep a small geometric inset so panels never hang off the gable.
  const endInset = 0.15;
  const usableLength = Math.max(0, length - endInset * 2);
  const perGroup = v.panelMaxColumns && v.panelMaxColumns > 0 ? v.panelMaxColumns : 0;
  // Fill the ridge with columns, inserting the lateral gap whenever a group is full.
  const centers: number[] = []; // offsets along the ridge from the ventilator centre
  if (usableLength > 0 && moduleAcross <= usableLength + 1e-9) {
    let pos = -usableLength / 2 + moduleAcross / 2; // first column centre
    centers.push(pos);
    for (let n = 1; n < 1000; n++) {
      // n is the index of the column about to be placed. When the previous
      // group has just filled up, insert the lateral gap before this column.
      const newGroup = perGroup > 0 && n % perGroup === 0;
      pos += colStep + (newGroup ? groupGap - seam : 0);
      if (pos + moduleAcross / 2 > usableLength / 2 + 1e-9) break;
      centers.push(pos);
    }
  }
  const split = (): number[][] => {
    if (!centers.length) return [];
    if (!perGroup) return [centers];
    const groups: number[][] = [];
    for (let i = 0; i < centers.length; i += perGroup) groups.push(centers.slice(i, i + perGroup));
    return groups;
  };
  const groups = split();
  const arrays: PVArray[] = [];
  const sides: Array<{ sign: 1 | -1; width: number; label: string }> = [
    { sign: 1, width: v.widthLeft, label: '左坡' },
    { sign: -1, width: v.widthRight, label: '右坡' },
  ];
  for (const side of sides) {
    if (side.width < 0.5) continue;
    // Down-slope span: ridge setback on the inner edge, cantilever on the eave edge.
    const usable = Math.max(0, side.width + overhang - ridgeEdge);
    const rows = Math.max(0, Math.floor((usable + 1e-9) / rowDepth));
    if (!rows || !groups.length) continue;
    // Panel local X runs along the ridge (gradient 0); local Z runs along +n (left
    // normal). Down-slope gradient along that axis is -slope*sign.
    const sx = 0;
    const sz = -slope * side.sign;
    const groupDepth = rows * moduleDown + (rows - 1) * (seam + rowGap);
    const midOffset = ridgeEdge + groupDepth / 2;
    // Centre height is the plane value at midOffset; geometry() adds sx/sz offsets.
    const centerHeight = ridgeHeight - slope * midOffset;
    groups.forEach((cols, gi) => {
      const along = (cols[0] + cols[cols.length - 1]) / 2;
      const px = c.x + ux * along + nx * side.sign * midOffset;
      const pz = c.z + uz * along + nz * side.sign * midOffset;
      arrays.push({
        id: `${v.id}-top-${side.sign > 0 ? 'l' : 'r'}-${gi + 1}`,
        name: `${v.name} ${tx(side.label)} ${gi + 1}`,
        x: px, z: pz,
        rows, columns: cols.length,
        tilt: 0, portrait,
        azimuth,
        connectedRows: true,
        module: { ...module },
        rowGap,
        surface: { sx, sz, height: centerHeight },
      } as PVArray);
    });
  }
  return arrays;
}

/** All ventilator bodies as keep-out obstacles on a roof. */
export function ventilatorKeepouts(list: readonly RoofVentilator[]): Obstacle[] {
  return list.map(v => ventilatorObstacle(v, { keepout: true }));
}

/** All ventilator bodies as shadow/occupancy obstacles on a roof. */
export function ventilatorBodies(list: readonly RoofVentilator[]): Obstacle[] {
  return list.map(v => ventilatorObstacle(v));
}
