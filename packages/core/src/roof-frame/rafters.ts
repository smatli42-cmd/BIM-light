// Krokve generátoru (S4b): v každé rovině střechy přímky po spádnici v rozteči. Krajní krokve leží nad
// rohy referenční čáry (bokem na líci zdi), délka mezi nimi se dělí rovnoměrně (rozteč nejvýš zadaná).
// Za rohy pokračuje stejný krok (úžlabí, nároží); u štítu je místo toho krajní krokev v přesahu.
// Přímka se ořízne obrysem roviny: dole okap (nebo úžlabí), nahoře hřeben (nebo nároží / štít pultu).
// Krokev končí „podle střechy“ (okap podle úhlu okapu, hřeben a štít svisle – beam/roof-cut.ts); námětek u nároží / úžlabí končí na boku nárožní krokve.
import { dot, type Vec2 } from '../geometry/index.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import type { RoofLine } from '../roof/lines.ts';
import { hollowEave, hollowLevels } from '../roof-overhang/hollow.ts';
import { planeZ, type RoofBound, type RoofPlane } from '../roof/planes.ts';
import { MIN_MEMBER } from './types.ts';
import {
  holesAt,
  holeRafterPositions,
  holeSides,
  planeHoles,
  trimmerMembers,
  type HoleSides,
  type PlaneHole,
} from './trimmers.ts';
import {
  distToSegment,
  lineKey,
  section,
  BY_ROOF,
  VERTICAL,
  type CutSpec,
  type FrameCtx,
  type MemberSpec,
  type P3,
} from './spec.ts';

/** Poloha krokve podél okapu a její stálé označení (číslo od první krokve nad rohem, `g0` / `g1` u štítu). */
export interface RafterPos {
  readonly s: number;
  readonly id: string;
}

/** Polohy krokví (souřadnice podél okapu) – rovnoměrně mezi krajními, krokem i za rohy. */
export function rafterPositions(
  ref: readonly [number, number],
  ext: readonly [number, number],
  w: number,
  spacing: number,
  gable: readonly [boolean, boolean],
): RafterPos[] {
  const a = ref[0] + w / 2;
  const b = ref[1] - w / 2;
  if (b - a < 1) return [{ s: (ref[0] + ref[1]) / 2, id: '0' }];
  // Obrys střechy je zaokrouhlený (vikýř na 0,1 mm): přesah délky do půl milimetru nesmí přidat krokev.
  const n = Math.max(1, Math.ceil((b - a - 0.5) / spacing));
  const step = (b - a) / n;
  const out: RafterPos[] = Array.from({ length: n + 1 }, (_, k) => ({ s: a + k * step, id: `${k}` }));
  const lo = ext[0] + w / 2;
  const hi = ext[1] - w / 2;
  if (gable[0]) {
    if (a - lo >= w) out.unshift({ s: lo, id: 'g0' });
  } else for (let k = -1; a + k * step >= lo; k--) out.unshift({ s: a + k * step, id: `${k}` });
  if (gable[1]) {
    if (hi - b >= w) out.push({ s: hi, id: 'g1' });
  } else for (let k = n + 1; a + k * step <= hi; k++) out.push({ s: a + k * step, id: `${k}` });
  return out;
}

interface Crossing {
  readonly t: number;
  readonly bound: RoofBound;
}

/** Úseky přímky {d·p = s} uvnitř obrysu roviny (t = n·p), s hranicemi na koncích. */
export function clipLine(p: RoofPlane, e: EdgeLine, s: number): [Crossing, Crossing][] {
  const poly = p.polygon;
  const xs: Crossing[] = [];
  poly.forEach((a, k) => {
    const b = poly[(k + 1) % poly.length] as Vec2;
    const sa = dot(e.d, a) - s;
    const sb = dot(e.d, b) - s;
    if (sa < 0 === sb < 0) return;
    const u = sa / (sa - sb);
    const x = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    xs.push({ t: dot(e.n, x), bound: p.bounds[k] ?? { kind: 'eave' } });
  });
  xs.sort((x, y) => x.t - y.t);
  const out: [Crossing, Crossing][] = [];
  for (let k = 0; k + 1 < xs.length; k += 2) out.push([xs[k] as Crossing, xs[k + 1] as Crossing]);
  return out;
}

const at = (e: EdgeLine, s: number, t: number): Vec2 => ({
  x: e.d.x * s + e.n.x * t,
  y: e.d.y * s + e.n.y * t,
});

/** Čára střechy mezi rovinou `i` a sousední rovinou na hranici, nejbližší k bodu. */
function lineBetween(ctx: FrameCtx, i: number, j: number, q: Vec2): RoofLine | undefined {
  const both = ctx.g.lines.filter((l) => l.planes.includes(i) && l.planes.includes(j));
  return both.sort((a, b) => distToSegment(q, a.a, a.b) - distToSegment(q, b.a, b.b))[0];
}

interface End {
  readonly t: number;
  readonly cut: CutSpec;
  readonly line?: RoofLine | undefined;
}

/** Konec u nároží / úžlabí: posun na bok nárožní krokve (do roviny krokve). */
function sideEnd(ctx: FrameCtx, e: EdgeLine, s: number, t: number, inner: number, l: RoofLine): End {
  const prefix = l.kind === 'hip' ? 'h' : 'v';
  if (!ctx.s.hips) return { t, cut: BY_ROOF, line: l };
  const len = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) || 1;
  const u = { x: (l.b.x - l.a.x) / len, y: (l.b.y - l.a.y) / len };
  const m0 = { x: -u.y, y: u.x };
  const toward = at(e, s, inner);
  const sign = Math.sign(dot(m0, { x: toward.x - l.a.x, y: toward.y - l.a.y })) || 1;
  const half = section(ctx, ctx.s.hipTypeId).width / 2;
  const a = { x: l.a.x + m0.x * sign * half, y: l.a.y + m0.y * sign * half };
  const du = dot(e.d, u);
  if (Math.abs(du) < 1e-6) return { t, cut: BY_ROOF, line: l };
  const p = { x: a.x + (u.x * (s - dot(e.d, a))) / du, y: a.y + (u.y * (s - dot(e.d, a))) / du };
  return { t: dot(e.n, p), cut: { kind: 'to', key: lineKey(prefix, l) }, line: l };
}

function endOf(ctx: FrameCtx, i: number, e: EdgeLine, s: number, c: Crossing, other: number): End {
  if (c.bound.kind !== 'plane' || c.bound.overlap) return { t: c.t, cut: BY_ROOF };
  const l = lineBetween(ctx, i, c.bound.plane, at(e, s, c.t));
  if (!l || l.kind === 'ridge' || l.kind === 'eave' || l.kind === 'gable')
    return { t: c.t, cut: BY_ROOF, line: l };
  return sideEnd(ctx, e, s, c.t, other, l);
}

/** Krokev, která jde od okapu ke hřebeni (pro kleštiny). */
export interface CommonRafter {
  readonly key: string;
  readonly plane: RoofPlane;
  readonly edge: EdgeLine;
  readonly s: number;
  readonly t0: number;
  readonly t1: number;
  readonly ridge: RoofLine;
}

/** Kusy krokve: celá, nebo přerušená otvorem (dolní kus k dolní výměně, horní od horní výměny). */
function pieces(lo: End, hi: End, holes: readonly PlaneHole[], w: number): [End, End, string][] {
  if (!holes.length) return [[lo, hi, '']];
  const out: [End, End, string][] = [];
  let from = lo;
  holes.forEach((h, i) => {
    // Kus pod prvním otvorem .d, nad posledním .h, mezi dvěma otvory .m1, .m2…
    if (h.t0 - w > from.t)
      out.push([from, { t: h.t0 - w, cut: { kind: 'to', key: `${h.key}t0` } }, i ? `.m${i}` : '.d']);
    // Otvor, který končí níž než předchozí (komín vedle okna), horní kus nevrátí dovnitř okna.
    if (h.t1 + w > from.t) from = { t: h.t1 + w, cut: { kind: 'to', key: `${h.key}t1` } };
  });
  if (from.t < hi.t) out.push([from, hi, '.h']);
  return out;
}

/** Polohy krokví roviny podél okapu (krajní krokve u otvorů). */
function planePositions(ctx: FrameCtx, p: RoofPlane, e: EdgeLine, sides: HoleSides, w: number) {
  const n = ctx.g.edges.length;
  const ds = p.polygon.map((v) => dot(e.d, v));
  const gable = [ctx.g.edges[(p.edge + n - 1) % n], ctx.g.edges[(p.edge + 1) % n]].map((x) => !!x?.gable);
  const pos = rafterPositions(
    [dot(e.d, e.a), dot(e.d, e.b)],
    [Math.min(...ds), Math.max(...ds)],
    w,
    ctx.s.spacing,
    [!!gable[0], !!gable[1]],
  );
  // Bez krokve v přesahu štítu nese přesah laťování a prkna přes štítovou zeď (nastavení generátoru).
  const shown = ctx.s.gableRafters ? pos : pos.filter((x) => !x.id.startsWith('g'));
  return holeRafterPositions(shown, sides, w);
}

/** Krokve všech rovin (a seznam běžných krokví okap → hřeben pro kleštiny); výměny u otvorů. */
export function rafterMembers(ctx: FrameCtx): { members: MemberSpec[]; common: CommonRafter[] } {
  const { g, s } = ctx;
  const w = section(ctx, s.rafterTypeId).width;
  const members: MemberSpec[] = [];
  const common: CommonRafter[] = [];
  for (const p of g.planes) {
    const e = g.edges[p.edge] as EdgeLine;
    const holes = planeHoles(ctx, p, e);
    const sides = holeSides(holes, w);
    const pos = planePositions(ctx, p, e, sides, w);
    const hollow = hollowEave(ctx.model, ctx.roof);
    const box = hollow && hollowLevels(ctx.model, ctx.roof, hollow, p.edge, g);
    const pt = (x: number, t: number): P3 => {
      const q = at(e, x, t);
      return { ...q, z: planeZ(g, p.edge, q) };
    };
    pos.forEach(({ s: x, id }) =>
      clipLine(p, e, x).forEach(([c0, c1], j) => {
        // Dutý bedněný okap: krokev končí svisle na líci fasády, v dutině není.
        const cut = box && c0.bound.kind === 'eave' ? e.c - box.face : null;
        const lo =
          cut !== null && c0.t < cut ? { t: cut, cut: VERTICAL } : endOf(ctx, p.edge, e, x, c0, c1.t);
        const hi = endOf(ctx, p.edge, e, x, c1, c0.t);
        const crossed = holesAt(holes, x, w);
        for (const [a, b, part] of pieces(lo, hi, crossed, w)) {
          if (b.t - a.t < MIN_MEMBER) continue;
          const key = `r${p.edge}:${id}${j ? `.${j}` : ''}${part}`;
          members.push({
            key,
            role: 'rafter',
            typeId: s.rafterTypeId,
            start: pt(x, a.t),
            end: pt(x, b.t),
            vAlign: 'bottom',
            hAlign: 'center',
            startCut: a.cut,
            endCut: b.cut,
            // Krajní krokve u otvoru jsou nové i ve stávajícím krovu.
            ...(holes.some((h) => id.startsWith(h.key)) && { status: 'new' as const }),
          });
          if (!crossed.length && c0.bound.kind === 'eave' && hi.line?.kind === 'ridge')
            common.push({ key, plane: p, edge: e, s: x, t0: lo.t, t1: hi.t, ridge: hi.line });
        }
      }),
    );
    const z = (q: Vec2) => planeZ(g, p.edge, q);
    for (const h of holes) members.push(...trimmerMembers(ctx, e, h, e.c - e.overhang, z, sides.idOf));
  }
  return { members, common };
}
