// Nový poloměr zaoblení uvnitř křivky (ED5 – řídicí kóta poloměru v profilu, STAV-editor-2d Rozhodl Code 50):
// oblouk mezi dvěma rovnými úseky zůstane tečný k oběma; jeho konce se posunou po sousedních úsecích
// (AutoCAD: znovu Zaoblit s jiným poloměrem). Vyboulení (středový úhel) se nemění.
import { add, carrierOf, dist, intersect, mul, norm, sub, type Path } from '../../geometry/index.ts';
import { pathSegments } from '../path.ts';
import type { DraftPath } from '../types.ts';

const straight = (p: Path | undefined) => !!p && (p.kind === 'line' || Math.abs(p.bulge) < 1e-12);

/** Křivka s obloukem `edge` o poloměru `r`; text = důvod odmítnutí. */
export function withFilletRadius(path: DraftPath, edge: number, r: number): DraftPath | string {
  const segs = pathSegments(path);
  const n = segs.length;
  const arc = segs[edge];
  const prev = edge > 0 ? segs[edge - 1] : path.closed ? segs[n - 1] : undefined;
  const next = edge < n - 1 ? segs[edge + 1] : path.closed ? segs[0] : undefined;
  if (!arc || arc.kind !== 'arc' || straight(arc) || !straight(prev) || !straight(next) || !prev || !next)
    return 'Poloměr jde změnit u oblouku, kružnice nebo zaoblení mezi dvěma rovnými úseky';
  const v = intersect(carrierOf(prev), carrierOf(next))[0];
  if (!v) return 'Rovné úseky u zaoblení jsou rovnoběžné';
  const d1 = norm(sub(prev.end, prev.start));
  const d2 = norm(sub(next.end, next.start));
  const turn = Math.acos(Math.max(-1, Math.min(1, d1.x * d2.x + d1.y * d2.y)));
  const t = r * Math.tan(turn / 2);
  if (t > dist(prev.start, v) + 1e-6 || t > dist(v, next.end) + 1e-6)
    return `Zaoblení R ${String(r).replace('.', ',')} se mezi sousední úseky nevejde`;
  const points = [...path.points];
  const nextStart = (edge + 1) % points.length;
  const round = (q: { x: number; y: number }) => ({
    x: Math.round(q.x * 1e6) / 1e6 + 0,
    y: Math.round(q.y * 1e6) / 1e6 + 0,
  });
  points[edge] = round(add(v, mul(d1, -t)));
  points[nextStart] = round(add(v, mul(d2, t)));
  return { ...path, points };
}
