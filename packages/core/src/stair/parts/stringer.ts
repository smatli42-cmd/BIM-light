// Schodnice (`stringer`, K2): pás po čáře rovného ramene. Pod stupni (středové pásy – počet a odsazení od
// okrajů, rovná / zubová horní hrana pod stupnicemi) nebo boční (stupně mezi nimi, horní hrana nad čárou
// předních hran o `above`). Výška pásu kolmo ke sklonu; zakončení dole a nahoře podle ends.ts. Na podestě
// (`landings`) obvodový rám z téhož pásu.
import { add, leftNormal, mul, sub, type Vec2 } from '../../geometry/index.ts';
import type { StairLanding } from '../layout.ts';
import { p3, prism } from '../prism.ts';
import type { StairSolid } from '../solids.ts';
import { bearingLevel, clipFoot, endExtra } from './ends.ts';
import { clipZ, extrude, stringerLats, type RunCtx, type Sec } from './frame.ts';
import type { StairStringerPart } from './types.ts';

/** Průřez pásu pod stupni u stupně k (pod stupnicemi). */
function underSec(c: RunCtx, p: StairStringerPart, k: number): Sec {
  const D = p.depth / Math.cos(Math.atan2(c.run.rise, c.run.going || 1));
  const top = c.top(k) - c.tread;
  const L0 = c.top(k - 1) - c.tread;
  const [u0, u1] = [c.edge(k - 1), c.edge(k)];
  return [[u0, L0 - D], [u1, top - D], [u1, top], p.shape === 'sawtooth' ? [u0, top] : [u0, L0]];
}

/** Horní hrana boční schodnice v místě u (nad čárou předních hran o `above`). */
const sideTop = (c: RunCtx, p: StairStringerPart, u: number) =>
  c.run.zStart + c.run.rise + (u * c.run.rise) / (c.run.going || 1) + p.above;

function sideSec(c: RunCtx, p: StairStringerPart, k: number): Sec {
  const D = p.depth / Math.cos(Math.atan2(c.run.rise, c.run.going || 1));
  const [u0, u1] = [c.edge(k - 1), c.edge(k)];
  return [
    [u0, sideTop(c, p, u0) - D],
    [u1, sideTop(c, p, u1) - D],
    [u1, sideTop(c, p, u1)],
    [u0, sideTop(c, p, u0)],
  ];
}

/** Tělesa schodnice na rovném rameni; `first` = pořadí prvního pásu dílu ve skladbě (klíč pro IFC). */
export function stringerRun(
  c: RunCtx,
  p: StairStringerPart,
  materialId: string | null,
  first: number,
): StairSolid[] {
  const n = c.run.index + 1;
  const floor = c.foot
    ? bearingLevel(c.g.bottom, p.foot, c.g.floors?.foot)
    : c.run.zStart - c.tread - p.depth;
  const out: StairSolid[] = [];
  stringerLats(p, c.run.width).forEach((lat, i) => {
    const [l0, l1] = [lat - p.width / 2, lat + p.width / 2];
    const key = `run:${n}:stringer:${first + i}`;
    const raw = (s: Sec, k: string) => {
      if (s.length)
        out.push({ faces: extrude(c.run, s, l0, l1), key: `${key}:${k}`, materialId, partId: p.id });
    };
    for (let k = 1; k <= c.run.treads; k++) {
      const sec = p.position === 'side' ? sideSec(c, p, k) : underSec(c, p, k);
      raw(c.foot ? clipFoot(sec, floor) : clipZ(sec, floor), String(k));
    }
    const under = p.position === 'under' ? c.tread : 0;
    if (c.foot) {
      const at = { u: 0, level: floor, height: p.depth, topLimit: c.top(1) - under };
      endExtra(p.foot, at, 'foot').forEach((s, j) => raw(s, `foot:${j + 1}`));
    }
    if (c.head) {
      const level = bearingLevel(c.g.top, p.head, c.g.floors?.head);
      const at = { u: c.edge(c.run.treads), level, height: p.depth, topLimit: c.g.top - under };
      endExtra(p.head, at, 'head').forEach((s, j) => raw(s, `head:${j + 1}`));
    }
  });
  return out;
}

/** Rám podesty z pásu schodnice po obvodu (dovnitř obrysu), pod pochozí vrstvou. */
export function stringerLanding(
  l: StairLanding,
  i: number,
  p: StairStringerPart,
  tread: number,
  materialId: string | null,
): StairSolid[] {
  const o = l.outline;
  const c = mul(
    o.reduce((a, q) => add(a, q), { x: 0, y: 0 }),
    1 / o.length,
  );
  const bw = Math.max(10, p.width);
  return o.map((a, j) => {
    const b = o[(j + 1) % o.length] as Vec2;
    const d = sub(b, a);
    const len = Math.hypot(d.x, d.y) || 1;
    const nIn = leftNormal(mul(d, 1 / len));
    const inward = (nIn.x * (c.x - a.x) + nIn.y * (c.y - a.y) > 0 ? 1 : -1) * bw;
    const ring = [a, b, add(b, mul(nIn, inward)), add(a, mul(nIn, inward))];
    return {
      key: `landing:${i + 1}:frame:${p.id}:${j + 1}`,
      faces: prism(
        ring.map((v) => p3(v, l.z - tread - p.depth)),
        ring.map((v) => p3(v, l.z - tread)),
      ),
      materialId,
      partId: p.id,
    };
  });
}
