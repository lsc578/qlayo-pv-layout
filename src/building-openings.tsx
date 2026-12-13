import {useMemo} from 'react';
import {DoubleSide} from 'three';
import type {SceneSite} from './domain';
import {gableSpans,spanRidge,type RoofPitch} from './pitched-roof';
import {gableCopingHeight} from './gable-parapet';
import type {Point} from './domain';

export type BuildingOpening = {
  id: string;
  kind: 'window' | 'door' | 'highwindow';
  position: [number, number, number];
  size: [number, number, number];
  rotation: number;
};

const GROUND = -3.5;
const MAX_OPENINGS = 240;

function localOutline(site: SceneSite): Point[] {
  if (site.outline && site.outline.length >= 3) return site.outline;
  const w = site.width / 2,
    d = site.depth / 2;
  return [
    { x: -w, z: -d },
    { x: w, z: -d },
    { x: w, z: d },
    { x: -w, z: d },
  ];
}

function signedArea(points: readonly Point[]) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    sum += a.x * b.z - b.x * a.z;
  }
  return sum / 2;
}

function wallTop(site: SceneSite) {
  if (site.pitch) return gableCopingHeight(site, site.pitch, site.wallHeight);
  return (site.flatHeight ?? 3.5) + site.wallHeight;
}

/**
 * Ridge axis in roof-local metres.
 * - axis 'z': slope runs along z, ridge line runs along x, gable ends are the x-min/x-max walls.
 * - axis 'x': slope runs along x, ridge line runs along z, gable ends are the z-min/z-max walls.
 * A user-defined ridge (pitch.ridge) overrides the direction.
 */
function ridgeAxisVector(pitch: RoofPitch | undefined): { x: number; z: number } {
  const ridge = pitch?.ridge;
  if (ridge) {
    const dx = ridge.b.x - ridge.a.x,
      dz = ridge.b.z - ridge.a.z;
    const len = Math.hypot(dx, dz);
    if (len > 1e-6) return { x: dx / len, z: dz / len };
  }
  return pitch?.axis === 'x' ? { x: 0, z: 1 } : { x: 1, z: 0 };
}

type Edge = {
  index: number;
  a: Point;
  dx: number;
  dz: number;
  length: number;
  nx: number;
  nz: number;
  /** |dot(edgeDir, ridgeDir)| — ~1 means the wall runs along the ridge (long wall), ~0 means gable end. */
  ridgeDot: number;
  rotation: number;
};

/**
 * Deterministic facade details for the 3D maquette.
 *
 * Rules (common factory-hall common sense):
 * - Gable-end walls (under each ridge end) always get doors — one per gable span, centred on that span's ridge.
 * - Long walls (parallel to the ridge) get doors evenly spaced along their length (e.g. 80 m hall → doors near 20 m and 60 m).
 * - High windows are one continuous clerestory band per wall, not a small window per bay.
 */
export function buildingOpenings(site: SceneSite, northAngle = 0): BuildingOpening[] {
  if (site.shadingOnly || site.carport) return [];
  const outline = localOutline(site);
  const height = wallTop(site) - GROUND;
  if (height < 3) return [];
  const winding = signedArea(outline) >= 0 ? 1 : -1;
  const ridge = ridgeAxisVector(site.pitch);
  const edges: Edge[] = outline.map((a, index) => {
    const b = outline[(index + 1) % outline.length];
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    const len = length || 1;
    const nx = (winding * dz) / len,
      nz = (-winding * dx) / len;
    const ridgeDot = Math.abs((dx / len) * ridge.x + (dz / len) * ridge.z);
    return { index, a, dx, dz, length, nx, nz, ridgeDot, rotation: Math.atan2(nx, nz) };
  });

  const spans = site.pitch ? gableSpans(site, site.pitch) : [];
  const gableCentres = spans.map(spanRidge); // ridge position along the slope axis, in roof-local metres
  const slopeAxis = site.pitch?.axis === 'x' ? 'x' : 'z';
  const END_MARGIN = 0.5; // keep doors off wall ends so they never spill into a corner/adjacent wall
  const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
  const worldAt = (edge: Edge, t: number) => ({
    x: edge.a.x + (edge.dx * t) / edge.length,
    z: edge.a.z + (edge.dz * t) / edge.length,
  });

  type Door = { edge: Edge; t: number; width: number; height: number; wx: number; wz: number; gable: boolean };
  const candidates: Door[] = [];
  const addDoor = (edge: Edge, t: number, width: number, gable: boolean) => {
    const lo = width / 2 + END_MARGIN,
      hi = edge.length - width / 2 - END_MARGIN;
    if (lo > hi) return; // wall too short to host a door of this width
    const ct = Math.max(lo, Math.min(hi, t));
    const w = worldAt(edge, ct);
    candidates.push({ edge, t: ct, width, height: Math.min(4.4, height * 0.56), wx: w.x, wz: w.z, gable });
  };
  for (const edge of edges) {
    if (edge.length < 6) continue;
    const isGableWall = edge.ridgeDot < 0.5; // wall perpendicular to the ridge
    if (!isGableWall) {
      // Long walls: evenly spaced, centred by length. 80 m hall -> doors near 20 m and 60 m.
      const count = edge.length >= 60 ? Math.min(4, Math.round(edge.length / 40)) : 1;
      const doorW = Math.min(4.8, (edge.length / count) * 0.22);
      for (let i = 0; i < count; i++) addDoor(edge, ((i + 0.5) / count) * edge.length, doorW, false);
    } else {
      // Gable ends: one door centred under every gable span's ridge, for any number of spans.
      const centres = gableCentres.length ? gableCentres : [0];
      const doorW = Math.min(4.8, (edge.length / centres.length) * 0.5);
      const axisCoord = (p: Point) => (slopeAxis === 'x' ? p.x : p.z);
      const dirComp = (slopeAxis === 'x' ? edge.dx : edge.dz) / edge.length;
      centres.forEach(centre => {
        const t = Math.abs(dirComp) > 1e-6 ? (centre - axisCoord(edge.a)) / dirComp : edge.length / 2;
        addDoor(edge, t, doorW, true);
      });
    }
  }
  // Global de-duplication: gable doors win, then drop any door overlapping an accepted one
  // (this is what stops two adjacent L-shaped wall segments putting doors on top of each other).
  candidates.sort((a, b) => Number(b.gable) - Number(a.gable) || a.edge.index - b.edge.index || a.t - b.t);
  const doors: Door[] = [];
  for (const d of candidates) {
    if (doors.some(o => dist(o.wx, o.wz, d.wx, d.wz) < (o.width + d.width) / 2 + 0.6)) continue;
    doors.push(d);
  }

  const result: BuildingOpening[] = [];
  const push = (
    edge: Edge,
    id: string,
    kind: BuildingOpening['kind'],
    t: number,
    y: number,
    width: number,
    openHeight: number,
  ) => {
    if (width < 0.8 || openHeight < 0.5) return;
    if (y + openHeight / 2 > GROUND + height - 0.15 || y - openHeight / 2 < GROUND + 0.02) return;
    const p = worldAt(edge, t);
    result.push({
      id: `${site.id}-${id}-${edge.index}`,
      kind,
      position: [p.x + edge.nx * 0.06, y, p.z + edge.nz * 0.06],
      size: [width, openHeight, 0.06],
      rotation: edge.rotation,
    });
  };

  for (const d of doors) {
    push(d.edge, d.gable ? 'door-gable' : 'door-long', 'door', d.t, GROUND + 0.05 + d.height / 2, d.width, d.height);
  }

  for (const edge of edges) {
    if (edge.length < 6) continue;
    // Lower windows: one per bay, skipping every window that overlaps a door on the same or a neighbouring wall.
    const bays = Math.min(20, Math.max(1, Math.floor(edge.length / 8)));
    const bay = edge.length / bays;
    for (let i = 0; i < bays; i++) {
      const t = (i + 0.5) * bay;
      const w = Math.min(2.4, bay * 0.46);
      if (w < 0.8) continue;
      const wp = worldAt(edge, t);
      if (doors.some(d => dist(d.wx, d.wz, wp.x, wp.z) < d.width / 2 + w / 2 + 0.4)) continue;
      push(edge, `window-${i}`, 'window', t, GROUND + height * 0.32, w, Math.min(1.3, height * 0.17));
    }
    // High window: a single continuous clerestory band across the whole wall.
    if (height > 6) {
      const bandInset = Math.min(0.8, edge.length * 0.04);
      push(edge, 'highwindow-band', 'highwindow', edge.length / 2, GROUND + height * 0.76, edge.length - bandInset * 2, Math.min(1.25, height * 0.14));
    }
  }
  return result.slice(0, MAX_OPENINGS);
}

const palette = {
  glass: '#93a3aa',
  highGlass: '#8ea6ad',
  door: '#b8c2c8',
  frame: '#68757c',
};

export function BuildingOpenings({ site, northAngle = 0, maquette = true }: { site: SceneSite; northAngle?: number; maquette?: boolean }) {
  const openings = useMemo(() => buildingOpenings(site, northAngle), [site, northAngle]);
  if (!openings.length) return null;
  return (
    <group name="building-openings">
      {openings.map(opening => {
        const [w, h] = opening.size;
        const fill = opening.kind === 'door' ? palette.door : opening.kind === 'highwindow' ? palette.highGlass : palette.glass;
        const material = maquette ? (
          <meshBasicMaterial color={fill} toneMapped={false} side={DoubleSide} />
        ) : (
          <meshStandardMaterial color={fill} roughness={0.62} metalness={0.05} side={DoubleSide} />
        );
        const frameMaterial = maquette ? (
          <meshBasicMaterial color={palette.frame} toneMapped={false} />
        ) : (
          <meshStandardMaterial color={palette.frame} roughness={0.78} metalness={0.12} />
        );
        return (
          <group key={opening.id} position={opening.position} rotation={[0, opening.rotation, 0]}>
            <mesh position={[0, 0, 0.02]} userData={{ siteId: site.id }}>
              <planeGeometry args={[w, h]} />
              {material}
            </mesh>
            <mesh position={[0, h / 2, 0.06]}>
              <boxGeometry args={[w + 0.14, 0.08, 0.12]} />
              {frameMaterial}
            </mesh>
            <mesh position={[0, -h / 2, 0.06]}>
              <boxGeometry args={[w + 0.14, 0.08, 0.12]} />
              {frameMaterial}
            </mesh>
            <mesh position={[-w / 2, 0, 0.06]}>
              <boxGeometry args={[0.08, h, 0.12]} />
              {frameMaterial}
            </mesh>
            <mesh position={[w / 2, 0, 0.06]}>
              <boxGeometry args={[0.08, h, 0.12]} />
              {frameMaterial}
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
