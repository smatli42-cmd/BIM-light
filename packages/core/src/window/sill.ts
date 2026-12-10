// Parapety okna (katalog okna-dveře 19, připomínky uživatele 2026-11-30): vnitřní deska a vnější plech leží
// na spodním ostění (z od 0), zapuštěné do ostění. V obloukové stěně volba tvaru každého zvlášť:
// „rovný“ (přímý na tětivě, přesah od líce v nejvzdálenějším bodě – nikde nezajede do stěny) nebo „podle
// stěny“ (přední i zadní hrana soustředné s obloukem, stejný přesah po celé délce, boky radiálně).
// Jeden obrys v půdorysu pro půdorys, 3D, pohled i IFC. Ve stěně kopíruje ostění své strany (Rozhodl Code 38):
// šikmé = lichoběžník, zalomené = vede do ozubu; přesah do stran se přičte k ostění. Počítá se z modelu.
import { add, arcData, dot, len, mul, norm, sub, type Path, type Vec2 } from '../geometry/index.ts';
import { pointAtStation } from '../opening/along.ts';
import { arcStep } from '../opening/jamb-map.ts';
import { profileOf, type Profile } from './cut.ts';
import { bodyPoint, sOfX, type FillPlace } from './place.ts';
import type { OpeningFill, WindowType } from './types.ts';

/** Výchozí přesah parapetu do stran za ostění na každé straně (mm) – stejně v půdorysu, pohledu i 3D. */
export const SILL_EXT = 20;
/** Výška vnějšího parapetu (plech s okapničkou) nad spodním ostěním (mm). */
export const OUTER_SILL = 20;
/** Okapnička vnějšího parapetu: zahnutý konec plechu dolů (mm, řez oknem). */
export const DRIP = 30;

export type SillSide = 'inner' | 'outer';
/** Tvar parapetu v obloukové stěně: rovný, nebo podle stěny. */
export type SillShape = 'straight' | 'wall';
export const SILL_SHAPES: readonly SillShape[] = ['straight', 'wall'];

/** Tvar parapetu; bez hodnoty = podle stěny (Rozhodl Code 17). */
export const sillShapeOf = (fill: Pick<OpeningFill, 'sillShape'>, side: SillSide): SillShape =>
  fill.sillShape?.[side] ?? 'wall';

export interface SillOutline {
  readonly side: SillSide;
  /** Zadní hrana (u rámu) a přední hrana – stejný počet bodů, zleva doprava v pohledu okna. */
  readonly back: readonly Vec2[];
  readonly front: readonly Vec2[];
  /**
   * Boky od rámu k přední hraně (stejný počet bodů), když parapet kopíruje šikmé / zalomené ostění v přímé
   * stěně; chybí = obdélník / oblouk mezi `back` a `front`.
   */
  readonly sides?: { readonly left: readonly Vec2[]; readonly right: readonly Vec2[] };
  /** Hrana na líci stěny (dva body) v přímé stěně – odtud kreslí značka parapet před stěnou. */
  readonly atFace?: readonly Vec2[];
  /** Výška spodku a vršku nad spodkem otvoru (mm). */
  readonly z0: number;
  readonly z1: number;
}

/** Přesah parapetu do stran za ostění (mm): vnější a vnitřní zvlášť, chybí = SILL_EXT. */
export const sillSideOf = (t: Pick<WindowType, 'sills'>, side: SillSide): number =>
  t.sills[side].side ?? SILL_EXT;

const isArc = (p: FillPlace) => p.wall.path.kind === 'arc' && Math.abs(p.wall.path.bulge) > 1e-9;

/** Bod na líci / offsetu stěny v hloubce v (od vnějšího líce), radiálně v místě x. */
const wallPoint = (p: FillPlace, x: number, v: number) =>
  pointAtStation(p.wall.path, sOfX(p, x), p.vExt + p.inward * v);

interface Depths {
  readonly vb: number;
  /** Hloubka líce stěny (0 vnější, tloušťka vnitřní). */
  readonly face: number;
  readonly front: number;
  readonly dir: 1 | -1;
}

function straight(p: FillPlace, d: Depths, x0: number, x1: number): [Vec2[], Vec2[]] {
  const back = [bodyPoint(p, x0, d.vb), bodyPoint(p, x1, d.vb)] as [Vec2, Vec2];
  const t = norm(sub(back[1], back[0]));
  let n = { x: -t.y, y: t.x };
  const toward = sub(bodyPoint(p, (x0 + x1) / 2, d.vb + d.dir), bodyPoint(p, (x0 + x1) / 2, d.vb));
  if (dot(n, toward) < 0) n = mul(n, -1);
  // Přední hrana rovnoběžně s rámem: přesah od líce tam, kde líc (v rozsahu parapetu) vybíhá nejdál.
  const c = arcData(p.wall.path as Extract<Path, { kind: 'arc' }>).center;
  const R = len(sub(wallPoint(p, (x0 + x1) / 2, d.face), c));
  const N = 32;
  let reach = -Infinity;
  for (let i = 0; i <= N; i++) {
    const q = add(back[0], mul(sub(back[1], back[0]), i / N));
    const onFace = add(c, mul(norm(sub(q, c)), R));
    reach = Math.max(reach, dot(sub(onFace, back[0]), n) + (d.front - d.face) * d.dir);
  }
  return [back, back.map((q) => add(q, mul(n, reach)))];
}

function curved(p: FillPlace, d: Depths, x0: number, x1: number): [Vec2[], Vec2[]] {
  // Zadní hrana soustředně s obloukem, posunutá pod rám tak, aby mezi rámem a parapetem nebyla mezera.
  const mid = (x0 + x1) / 2;
  const [a, b] = [bodyPoint(p, 0, d.vb), bodyPoint(p, p.width, d.vb)];
  const t = norm(sub(b, a));
  let n = { x: -t.y, y: t.x };
  if (dot(n, sub(bodyPoint(p, mid, d.vb + d.dir), bodyPoint(p, mid, d.vb))) < 0) n = mul(n, -1);
  const sag = Math.max(0, dot(sub(wallPoint(p, mid, d.vb), bodyPoint(p, mid, d.vb)), n));
  const vBack = d.vb - d.dir * sag;
  const step = Math.min(arcStep(p.wall.path), (x1 - x0) / 8);
  const n1 = Math.max(2, Math.ceil((x1 - x0) / step));
  const xs = Array.from({ length: n1 + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n1);
  return [xs.map((x) => wallPoint(p, x, vBack)), xs.map((x) => wallPoint(p, x, d.front))];
}

/** Parapety okna (prázdné u dveří a okna bez parapetu). */
export function sillOutlines(p: FillPlace): SillOutline[] {
  const t = p.type;
  if (t.kind !== 'window' || p.opening.sill <= 0) return [];
  const d0 = p.frameDepth;
  const d1 = d0 + t.frame.depth;
  const sides: [SillSide, Depths, number][] = [];
  if (t.sills.inner.on)
    sides.push([
      'inner',
      { vb: d1, face: p.thickness, front: p.thickness + t.sills.inner.overhang, dir: 1 },
      t.sills.inner.thickness,
    ]);
  if (t.sills.outer.on)
    sides.push(['outer', { vb: d0, face: 0, front: -t.sills.outer.overhang, dir: -1 }, OUTER_SILL]);
  const pr = profileOf(p);
  return sides.map(([side, d, z1]) => {
    const ext = sillSideOf(t, side);
    const at = (v: number) => {
      const r = pr.delta(v);
      return [-ext - Math.max(0, r.left), p.width + ext + Math.max(0, r.right)] as const;
    };
    const [x0, x1] = at(d.vb + 0.01 * d.dir);
    if (isArc(p)) {
      const [back, front] =
        sillShapeOf(p.fill, side) === 'straight' ? straight(p, d, x0, x1) : curved(p, d, x0, x1);
      return { side, back, front, z0: 0, z1 };
    }
    const edges = revealEdges(pr, d, at);
    const face = at(d.face - 0.01 * d.dir);
    const out: SillOutline = {
      side,
      back: [bodyPoint(p, x0, d.vb), bodyPoint(p, x1, d.vb)],
      front: [bodyPoint(p, face[0], d.front), bodyPoint(p, face[1], d.front)],
      atFace: [bodyPoint(p, face[0], d.face), bodyPoint(p, face[1], d.face)],
      z0: 0,
      z1,
    };
    // Rovné ostění (boky všude stejně daleko) = obdélník mezi zadní a přední hranou.
    if (edges.every(([l, r]) => Math.abs(l - x0) < 1e-6 && Math.abs(r - x1) < 1e-6)) return out;
    const pts = [...edges, [face[0], face[1], d.front] as const];
    return {
      ...out,
      sides: {
        left: pts.map(([l, , v]) => bodyPoint(p, l, v)),
        right: pts.map(([, r, v]) => bodyPoint(p, r, v)),
      },
    };
  });
}

/**
 * Boky parapetu ve stěně od rámu k líci [x vlevo, x vpravo, hloubka]: v každém zlomu ostění dvojice bodů
 * (před / za zlomem), mezi zlomy přímka – šikmé ostění dá lichoběžník, zalomené schod do ozubu.
 */
function revealEdges(pr: Profile, d: Depths, at: (v: number) => readonly [number, number]) {
  const e = 0.01;
  const [lo, hi] = [Math.min(d.vb, d.face), Math.max(d.vb, d.face)];
  const inner = pr.samples.filter((v) => v > lo + 2 * e && v < hi - 2 * e);
  const vs = [d.vb, ...(d.dir > 0 ? inner : [...inner].reverse()), d.face];
  const out: (readonly [number, number, number])[] = [];
  vs.forEach((v, i) => {
    const before = i > 0 ? at(v - e * d.dir) : null;
    const after = i < vs.length - 1 ? at(v + e * d.dir) : null;
    for (const x of [before, after]) {
      const last = out[out.length - 1];
      if (x && !(last && Math.abs(last[0] - x[0]) < 1e-6 && Math.abs(last[1] - x[1]) < 1e-6 && last[2] === v))
        out.push([x[0], x[1], v]);
    }
  });
  // Body na přímce mezi sousedy vynechat (šikmé ostění má jen dva).
  return out.filter((q, i) => {
    const [a, b] = [out[i - 1], out[i + 1]];
    if (!a || !b) return true;
    const col = (k: 0 | 1) => Math.abs((q[k] - a[k]) * (b[2] - a[2]) - (b[k] - a[k]) * (q[2] - a[2])) < 1e-6;
    return !(col(0) && col(1));
  });
}

/** Uzavřený obrys parapetu v půdorysu (zadní hrana, pak přední pozpátku). */
export const sillRing = (s: SillOutline): Vec2[] =>
  s.sides ? [...s.sides.left, ...[...s.sides.right].reverse()] : [...s.back, ...[...s.front].reverse()];
