// Části pohledu na strop, které nejsou hranou ani plochou: rastr kazet a lamel a záclona s kolejnicí v kaslíku
// (návrh podhledů, kap. 5). Rastr je od středu úrovně; od rohu a řezané kazety přijdou s P9.
import type { PlanePolygon } from '../covering/polygon.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import { offsetChain, type Chain } from './edge-chain.ts';
import { lerp, ringsOf } from './segments.ts';
import type { CeilingPanel } from './types.ts';

/** Úseky přímky `x = at` uvnitř ploch; `turned` = přímky `y = at`. */
function cuts(rings: readonly (readonly Vec2[])[], at: number, turned: boolean): [Vec2, Vec2][] {
  const flip = (p: Vec2): Vec2 => (turned ? { x: p.y, y: p.x } : p);
  const hits = rings.flatMap((r) =>
    r.flatMap((a, i) => {
      const [p, q] = [flip(a), flip(r[(i + 1) % r.length] as Vec2)];
      return p.x <= at === q.x <= at ? [] : [p.y + ((at - p.x) / (q.x - p.x)) * (q.y - p.y)];
    }),
  );
  hits.sort((a, b) => a - b);
  const out: [Vec2, Vec2][] = [];
  for (let i = 0; i + 1 < hits.length; i += 2)
    out.push([flip({ x: at, y: hits[i] as number }), flip({ x: at, y: hits[i + 1] as number })]);
  return out;
}

/** Spáry po `step` od středu; vyšel-li by krajní díl užší než polovina, je ve středu díl místo spáry. */
function joints(a: number, b: number, step: number): number[] {
  const rest = ((b - a) / 2) % step;
  const from = (a + b) / 2 + (rest > 1 && rest < step / 2 ? step / 2 : 0);
  const first = from - Math.floor((from - a) / step) * step;
  const n = Math.floor((b - first) / step) + 1;
  return Array.from({ length: Math.max(0, n) }, (_, i) => first + i * step).filter(
    (v) => v > a + 1 && v < b - 1,
  );
}

/** Spáry kazet nebo lamel v ploše úrovně. */
export function panelJoints(polygons: readonly PlanePolygon[], panel: CeilingPanel): [Vec2, Vec2][] {
  const rings = ringsOf(polygons);
  const pts = rings.flat();
  if (!pts.length) return [];
  const lines = (step: number, turned: boolean) => {
    const v = pts.map((p) => (turned ? p.y : p.x));
    return joints(Math.min(...v), Math.max(...v), step).flatMap((at) => cuts(rings, at, turned));
  };
  if (panel.kind === 'slat') return lines(panel.width + panel.gap, true);
  return [...lines(panel.width, false), ...lines(panel.length, true)];
}

/** Bod čáry ve vzdálenosti `s` od začátku a kolmice vlevo. */
function station(line: readonly Vec2[], s: number): { p: Vec2; n: Vec2 } | null {
  let done = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i] as Vec2, line[i + 1] as Vec2];
    const l = dist(a, b);
    if (l > 0 && done + l >= s)
      return { p: lerp(a, b, (s - done) / l), n: { x: -(b.y - a.y) / l, y: (b.x - a.x) / l } };
    done += l;
  }
  return null;
}

/** Vlna záclony (mm): odsazení konce od stěny, délka půlvlny, výška vlny a počet půlvln na každé straně. */
const WAVE = { end: 150, half: 80, height: 35, count: 9 } as const;

/** Záclona shrnutá na obou koncích kaslíku a kolejnice jeho středem. */
export function curtainLines(c: Chain, width: number): { rail: readonly Vec2[]; waves: readonly Vec2[][] } {
  const line = offsetChain(c, width / 2);
  const full = line.slice(1).reduce((s, p, i) => s + dist(line[i] as Vec2, p), 0);
  const count = Math.min(WAVE.count, Math.floor((full / 2 - WAVE.end) / WAVE.half));
  const at = (s: number, v: number): Vec2[] => {
    const q = station(line, s);
    return q ? [{ x: q.p.x + q.n.x * v, y: q.p.y + q.n.y * v }] : [];
  };
  const wave = (from: number, dir: 1 | -1) =>
    Array.from({ length: count * 4 + 1 }, (_, i) =>
      at(from + (dir * i * WAVE.half) / 4, WAVE.height * Math.sin((i * Math.PI) / 4)),
    ).flat();
  const end = Math.min(100, full / 4);
  const inner = line.slice(1, -1);
  return {
    rail: [...at(end, 0), ...inner, ...at(full - end, 0)],
    waves: count > 0 ? [wave(WAVE.end, 1), wave(full - WAVE.end, -1)] : [],
  };
}
