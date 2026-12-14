// Šikmá čára dělení při rozdělení stěny (dělení ploch D2, kontrola rozdílu 2026-12-14): body se přepočtou
// na část tak, aby přímka zůstala na místě – nové body leží na okrajích části (nebo na podlaze). Čára celá
// pod podlahou části na ní neleží: část je nad ní (strana +).
import type { Divider, FreePoint } from '../division/types.ts';
import type { FaceRun } from './faces.ts';

export type FreeOnPart = { pts: readonly [FreePoint, FreePoint] } | { side: '+' } | null;

const r = (x: number) => Math.max(0, Math.round(x * 10) / 10);

/** u bodu na líci R (null = vazba na otvor – přímka se nepřepočítá). */
const uOn = (p: FreePoint, R: FaceRun): number | null =>
  p.u.from === 'start' ? p.u.d : p.u.from === 'end' ? R.length - p.u.d : null;

/** Body šikmé čáry `d` líce R na části P; null = nechat beze změny (vazba na otvor, strop). */
export function freeOnPart(d: Divider, R: FaceRun, P: FaceRun): FreeOnPart {
  if (d.dir !== 'free' || !d.pts || d.pts.some((p) => p.v.from !== 'floor')) return null;
  const [a, b] = d.pts.map((p) => {
    const u = uOn(p, R);
    return u === null ? null : { u: P.uOf(R.at(u).point), v: p.v.d };
  });
  if (!a || !b || Math.abs(b.u - a.u) < 1) return null;
  const k = (b.v - a.v) / (b.u - a.u);
  const vAt = (u: number) => a.v + k * (u - a.u);
  let [u0, u1] = [0, P.length];
  const [v0, v1] = [vAt(u0), vAt(u1)];
  if (v0 < 0 && v1 < 0) return { side: '+' };
  // Konec pod podlahou části: přímka se zkrátí na průsečík s podlahou (v = 0).
  if (v0 < 0) u0 = a.u - a.v / k;
  if (v1 < 0) u1 = a.u - a.v / k;
  const at = (u: number): FreePoint => ({
    u: u <= P.length / 2 ? { from: 'start', d: r(u) } : { from: 'end', d: r(P.length - u) },
    v: { from: 'floor', d: r(vAt(u)) },
  });
  return { pts: [at(u0), at(u1)] };
}
