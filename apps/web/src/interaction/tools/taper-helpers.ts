// Pomocníci metody Lichoběžníková nástroje Stěna (STAV-steny-tvar): náhled klínu a údaje trackeru.
import { add, leftNormal, mul, norm, sub, type Path, type Vec2 } from '@bim-light/core';
import { taperThicknesses } from '../../session/new-wall-taper.ts';
import type { Session } from '../../session/session.ts';
import type { TrackerField } from '../types.ts';

/** Náhled klínu: referenční čára rovná, druhý líc šikmo (u osy oba líce). */
export function taperGhost(s: Session, path: Path): Vec2[] {
  const t = taperThicknesses(s);
  const n = mul(leftNormal(norm(sub(path.end, path.start))), s.wallSide === 'left' ? 1 : -1);
  const k = s.wallRefLine === 'axis' ? 0.5 : s.wallRefLine === 'opp-face' ? 1 : 0;
  const at = (p: Vec2, d: number) => add(p, mul(n, d));
  return [
    at(path.start, -k * t.start),
    at(path.end, -k * t.end),
    at(path.end, (1 - k) * t.end),
    at(path.start, (1 - k) * t.start),
  ];
}

/** Tloušťky v trackeru (zadávají se v info boxu). */
export function taperFields(s: Session): TrackerField[] {
  if (s.wallMethod !== 'taper') return [];
  const t = taperThicknesses(s);
  return [
    { label: 'Tl. začátek', value: String(t.start), active: false },
    { label: 'Tl. konec', value: String(t.end), active: false },
  ];
}
