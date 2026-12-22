// Kopírovat v rozteči (S4a): směry a jeden příkaz selection.copyArray – společné pro dnešní info box
// (BeamArray.tsx) a panel s obrázky (beam-panel).
import { beamFrame, findBeam } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export type ArrayDir = 'normal' | 'x' | 'y' | '-x' | '-y';

export const ARRAY_DIRS: [ArrayDir, string][] = [
  ['normal', 'kolmo na vybraný trám (další vazba)'],
  ['x', 'po ose X (doprava)'],
  ['-x', 'po ose X (doleva)'],
  ['y', 'po ose Y (nahoru)'],
  ['-y', 'po ose Y (dolů)'],
];

/** Jednotkový směr kopie v půdorysu. */
function direction(s: Session, d: ArrayDir): { x: number; y: number } {
  if (d === 'x') return { x: 1, y: 0 };
  if (d === '-x') return { x: -1, y: 0 };
  if (d === 'y') return { x: 0, y: 1 };
  if (d === '-y') return { x: 0, y: -1 };
  const b = findBeam(s.model, s.selection.beams[0]);
  if (!b) return { x: 1, y: 0 };
  const f = beamFrame({ ...b.start }, { ...b.end }, 0);
  const n = Math.abs(f.a.z) > 0.9999 ? { x: 1, y: 0 } : { x: f.left.x, y: f.left.y };
  const l = Math.hypot(n.x, n.y) || 1;
  return { x: n.x / l, y: n.y / l };
}

/** Zkopíruje celý výběr N× po směru s roztečí (jeden příkaz, jedno Zpět). */
export function copyInArray(s: Session, o: { dir: ArrayDir; spacing: number; count: number }) {
  const u = direction(s, o.dir);
  return s.run('selection.copyArray', {
    beamIds: s.selection.beams,
    wallIds: s.selection.walls,
    slabIds: s.selection.slabs,
    roofIds: s.selection.roofs,
    vector: { x: Math.round(u.x * o.spacing * 10) / 10, y: Math.round(u.y * o.spacing * 10) / 10 },
    count: o.count,
  });
}
