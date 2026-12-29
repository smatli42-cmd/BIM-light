// Záclona s kolejnicí v kaslíku v pohledu na strop (návrh podhledů, kap. 5); rastr kazet a lamel dává panel-grid.ts.
import { dist, type Vec2 } from '../geometry/index.ts';
import { offsetChain, type Chain } from './edge-chain.ts';
import { lerp } from './segments.ts';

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
