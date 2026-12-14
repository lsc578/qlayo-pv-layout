import { useMemo } from 'react';
import * as T from 'three';
import { MaquetteWallMaterial } from './maquette-material';
import type { Point } from './domain';

type Vent = {
  id: string; name: string; a: Point; b: Point; nx: number; nz: number;
  widthLeft: number; widthRight: number; height: number; topHeight: number; slope: number;
  topA: [number, number, number]; topB: [number, number, number];
  eaveAL: [number, number, number]; eaveBL: [number, number, number];
  eaveAR: [number, number, number]; eaveBR: [number, number, number];
  baseA: [number, number, number]; baseB: [number, number, number];
  baseAL: [number, number, number]; baseBL: [number, number, number];
  baseAR: [number, number, number]; baseBR: [number, number, number];
};

/** Double-pitch roof ventilator sitting on a gable ridge. Geometry is in world space. */
export function VentilatorMesh({ vent, delivery = false, selected = false }: { vent: Vent; delivery?: boolean; selected?: boolean }) {
  const geometry = useMemo(() => {
    const { topA, topB, eaveAL, eaveBL, eaveAR, eaveBR, baseA, baseB, baseAL, baseBL, baseAR, baseBR } = vent;
    const tri = (p: readonly number[], q: readonly number[], r: readonly number[]) => [...p, ...q, ...r];
    const quad = (p: readonly number[], q: readonly number[], r: readonly number[], s: readonly number[]) =>
      [...tri(p, q, r), ...tri(p, r, s)];
    const pos: number[] = [];
    // Double-pitch cap.
    pos.push(...quad(topA, topB, eaveBL, eaveAL));
    pos.push(...quad(topB, topA, eaveAR, eaveBR));
    // Vertical clerestory walls from the host roof up to the eaves.
    pos.push(...quad(baseAL, baseBL, eaveBL, eaveAL));
    pos.push(...quad(baseAR, eaveAR, eaveBR, baseBR));
    // End faces follow the host roof V and are split at its ridge.
    pos.push(...quad(baseAL, eaveAL, topA, baseA));
    pos.push(...quad(baseA, topA, eaveAR, baseAR));
    pos.push(...quad(baseBL, eaveBL, topB, baseB));
    pos.push(...quad(baseB, topB, eaveBR, baseBR));
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return {
      g,
      edges: [
        topA, topB,
        topA, eaveAL, topB, eaveBL,
        topA, eaveAR, topB, eaveBR,
        eaveAL, baseAL, eaveBL, baseBL,
        eaveAR, baseAR, eaveBR, baseBR,
        baseAL, baseA, baseA, baseAR,
        baseBL, baseB, baseB, baseBR,
      ],
    };
  }, [vent]);

  const edgePositions = useMemo(() => new Float32Array(geometry.edges.flat()), [geometry]);

  return <group>
    <mesh geometry={geometry.g} castShadow receiveShadow userData={{ objectId: vent.id }}>
      {delivery
        ? <meshStandardMaterial color="#d9dde3" metalness={0.1} roughness={0.7} side={T.DoubleSide} />
        : <MaquetteWallMaterial />}
    </mesh>
    {!delivery && <lineSegments>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[edgePositions, 3]} /></bufferGeometry>
      <lineBasicMaterial color={selected ? '#6b8a94' : '#969e9c'} transparent opacity={selected ? 0.8 : 0.45} toneMapped={false} />
    </lineSegments>}
  </group>;
}
