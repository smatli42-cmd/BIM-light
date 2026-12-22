// Volba zakončení konce trámu společná pro dnešní info box (BeamEnds.tsx) a panel s obrázky (beam-panel):
// kandidáti pro „oříznout k prvku“, střecha nad trámem a doplnění úhlu / střechy / nejbližšího prvku.
import {
  allBeams,
  allRoofs,
  allSlabs,
  BEAM_ROLE_NAMES,
  pointInPolygon,
  type Beam,
  type BeamEndCut,
  type BeamEndCutKind,
  type Model,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';

const NEAR = 2500;

/** Trámy a desky poblíž konce (kandidáti pro „oříznout k prvku“). */
export function cutCandidates(m: Model, b: Beam, end: 'start' | 'end'): [string, string][] {
  const p = b[end];
  // Vzdálenost konce k ose trámu (nejbližší bod úsečky) – nejbližší trám je první volba.
  const d = (q: Beam) => {
    const v = { x: q.end.x - q.start.x, y: q.end.y - q.start.y, z: q.end.z - q.start.z };
    const w = { x: p.x - q.start.x, y: p.y - q.start.y, z: p.z - q.start.z };
    const l2 = v.x * v.x + v.y * v.y + v.z * v.z || 1;
    const t = Math.max(0, Math.min(1, (w.x * v.x + w.y * v.y + w.z * v.z) / l2));
    return Math.hypot(w.x - v.x * t, w.y - v.y * t, w.z - v.z * t);
  };
  const beams = allBeams(m)
    .filter((q) => q.id !== b.id && q.storeyId === b.storeyId && d(q) < NEAR)
    .sort((x, y) => d(x) - d(y))
    .map((q): [string, string] => [q.id, `${BEAM_ROLE_NAMES[q.role]} ${m.beamTypes[q.typeId]?.name ?? ''}`]);
  const slabs = allSlabs(m)
    .filter((s) => s.storeyId === b.storeyId)
    .map((s): [string, string] => [s.id, `Deska ${m.slabTypes[s.typeId]?.name ?? ''}`]);
  return [...beams, ...slabs];
}

/** Střecha podlaží trámu nad jeho středem (nebo první na podlaží). */
function roofOver(m: Model, b: Beam): string | null {
  const mid = { x: (b.start.x + b.end.x) / 2, y: (b.start.y + b.end.y) / 2 };
  const roofs = allRoofs(m).filter((r) => r.storeyId === b.storeyId);
  return (roofs.find((r) => pointInPolygon(mid, r.outline)) ?? roofs[0])?.id ?? null;
}

/** Volba druhu zakončení: doplní úhel, střechu nad trámem nebo nejbližší prvek. */
export function pickCut(
  s: Session,
  b: Beam,
  kind: BeamEndCutKind,
  opts: readonly [string, string][],
  set: (c: BeamEndCut) => void,
) {
  if (kind === 'angle') return set({ kind, angle: 30 });
  if (kind === 'roof' || kind === 'roofPlane') {
    const roofId = roofOver(s.model, b);
    if (roofId) return set({ kind, roofId });
    return s.toast('Nad trámem není střecha.', 'bad');
  }
  if (kind === 'miter') return s.toast('Pokos se dělá nástrojem Spojit prvky (E).', 'bad');
  if (kind !== 'element') return set({ kind });
  const first = opts[0];
  if (first) set({ kind, elementId: first[0] });
  else s.toast('U konce není žádný trám ani deska.', 'bad');
}
