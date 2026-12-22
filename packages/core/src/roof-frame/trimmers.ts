// Výměny u otvorů ve střeše (rozhodnutí 11 Krovy + 15 Otvory ve střeše: „krov u všech otvorů automaticky
// vygeneruje výměny“; tesařská praxe): u každého otvoru v rovině střechy
// - krajní krokve těsně vedle otvoru (osa o půl šířky krokve za hranou otvoru; běžné krokve blíž než šířka
//   krokve se vynechají),
// - krokve mezi nimi se přeruší: dolní kus končí na dolní výměně, horní začíná na horní výměně,
// - výměny = trámy průřezu krokve po vrstevnici střechy mezi krajními krokvemi pod a nad otvorem.
// Otvor, který zasahuje přes okap (vikýř s čelem v líci fasády), dolní výměnu nemá. Pozednici, kterou otvor
// přetne, rozdělí na dva kusy. Počítá se v souřadnicích okapu roviny (s podél okapu, t kolmo).
import { dot, type Vec2 } from '../geometry/index.ts';
import type { EdgeLine } from '../roof/edge-lines.ts';
import { roofHoles } from '../roof/holes.ts';
import { roofWindowHoles } from '../roof-window/cut.ts';
import type { RoofPlane } from '../roof/planes.ts';
import { insidePoly, section, type FrameCtx, type MemberSpec } from './spec.ts';

/** Otvor v souřadnicích okapu roviny. */
export interface PlaneHole {
  readonly key: string;
  readonly edge: number;
  readonly s0: number;
  readonly s1: number;
  readonly t0: number;
  readonly t1: number;
}

const centroid = (p: readonly Vec2[]): Vec2 => ({
  x: p.reduce((s, q) => s + q.x, 0) / p.length,
  y: p.reduce((s, q) => s + q.y, 0) / p.length,
});

/** Otvory ve střeše, jejichž střed leží v rovině p (obdélník v souřadnicích okapu). */
export function planeHoles(ctx: FrameCtx, p: RoofPlane, e: EdgeLine): PlaneHole[] {
  if (!ctx.s.trimmers) return [];
  return [...roofHoles(ctx.model, ctx.roof.id), ...roofWindowHoles(ctx.model, ctx.roof.id)]
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => insidePoly(centroid(h), p.polygon))
    .map(({ h, i }) => {
      const ss = h.map((q) => dot(e.d, q));
      const ts = h.map((q) => dot(e.n, q));
      return {
        key: `x${p.edge}.${i}`,
        edge: p.edge,
        s0: Math.min(...ss),
        s1: Math.max(...ss),
        t0: Math.min(...ts),
        t1: Math.max(...ts),
      };
    });
}

/** Krajní krokve otvorů roviny: polohy a označení; `idOf` = krokev, o kterou se opře výměna (`<otvor>a` / `b`). */
export interface HoleSides {
  readonly pos: readonly { readonly s: number; readonly id: string }[];
  readonly idOf: ReadonlyMap<string, string>;
}

interface Side {
  readonly s: number;
  readonly id: string;
  /** Otvor leží za krokví (a) nebo před ní (b). */
  readonly at: 'a' | 'b';
}

/** Společná poloha krokví, které by se překryly: těsně vedle otvorů, mezi dvěma okny uprostřed; null = nevejde se. */
function sharedPosition(group: readonly Side[]): number | null {
  const a = Math.min(...group.filter((x) => x.at === 'a').map((x) => x.s));
  const b = Math.max(...group.filter((x) => x.at === 'b').map((x) => x.s));
  if (!Number.isFinite(a)) return b;
  if (!Number.isFinite(b)) return a;
  return b <= a + 1 ? (a + b) / 2 : null;
}

/**
 * Krajní krokve u otvorů. Kde by se dvě překryly (okna v sousedních polích, okna nad sebou), nese obě okna
 * jedna společná krokev (tesařská praxe, fronta-nalezu-2 DP-8). Užší mezera než krokev zůstane, jak je –
 * krokev by zasáhla do otvoru.
 */
export function holeSides(holes: readonly PlaneHole[], w: number): HoleSides {
  const sides = holes
    .flatMap((h): Side[] => [
      { s: h.s0 - w / 2, id: `${h.key}a`, at: 'a' },
      { s: h.s1 + w / 2, id: `${h.key}b`, at: 'b' },
    ])
    .sort((x, y) => x.s - y.s);
  const groups: Side[][] = [];
  for (const x of sides) {
    const g = groups.at(-1);
    if (g && x.s - (g[0] as Side).s < w && sharedPosition([...g, x]) !== null) g.push(x);
    else groups.push([x]);
  }
  return {
    pos: groups.map((g) => ({ s: sharedPosition(g) ?? (g[0] as Side).s, id: (g[0] as Side).id })),
    idOf: new Map(groups.flatMap((g) => g.map((x) => [x.id, (g[0] as Side).id] as const))),
  };
}

/** Polohy krokví po úpravě u otvorů: krajní krokve u otvorů, běžné u nich vynechané. */
export function holeRafterPositions(pos: HoleSides['pos'], sides: HoleSides, w: number): HoleSides['pos'] {
  const keep = pos.filter((p) => sides.pos.every((x) => Math.abs(x.s - p.s) >= w));
  return [...keep, ...sides.pos].sort((a, b) => a.s - b.s);
}

/** Otvor, kterým krokev v poloze s prochází (mezi krajními krokvemi). */
export const holeAt = (holes: readonly PlaneHole[], s: number, w: number): PlaneHole | undefined =>
  holes.find((h) => s > h.s0 - w / 2 + 1 && s < h.s1 + w / 2 - 1);

/** Šířka výměny v půdorysu (průřez krokve). */
export const trimmerWidth = (ctx: FrameCtx): number => section(ctx, ctx.s.rafterTypeId).width;

/** Dolní a horní výměna otvoru (dolní jen, když otvor nezačíná pod okapem `tEave`). */
export function trimmerMembers(
  ctx: FrameCtx,
  e: EdgeLine,
  hole: PlaneHole,
  tEave: number,
  z: (q: Vec2) => number,
  idOf: HoleSides['idOf'],
): MemberSpec[] {
  const side = (k: 'a' | 'b') => idOf.get(`${hole.key}${k}`) ?? `${hole.key}${k}`;
  const w = trimmerWidth(ctx);
  const at = (s: number, t: number): Vec2 => ({ x: e.d.x * s + e.n.x * t, y: e.d.y * s + e.n.y * t });
  const beam = (key: string, t: number): MemberSpec => {
    const [a, b] = [at(hole.s0, t), at(hole.s1, t)];
    return {
      key,
      role: 'trimmer',
      typeId: ctx.s.rafterTypeId,
      status: 'new',
      start: { ...a, z: z(a) },
      end: { ...b, z: z(b) },
      vAlign: 'bottom',
      hAlign: 'center',
      startCut: { kind: 'to', key: `r${hole.edge}:${side('a')}` },
      endCut: { kind: 'to', key: `r${hole.edge}:${side('b')}` },
    };
  };
  const out = [beam(`${hole.key}t1`, hole.t1 + w / 2)];
  if (hole.t0 - w > tEave) out.unshift(beam(`${hole.key}t0`, hole.t0 - w / 2));
  return out;
}

/** Pozednice přetnutá otvorem se rozdělí na dva kusy (otvor přes okap – vikýř v líci fasády). */
export function splitByHoles(
  ctx: FrameCtx,
  plates: readonly MemberSpec[],
  holes: readonly Vec2[][],
): MemberSpec[] {
  if (!ctx.s.trimmers || !holes.length) return [...plates];
  return plates.flatMap((m) => {
    const d = { x: m.end.x - m.start.x, y: m.end.y - m.start.y };
    const len = Math.hypot(d.x, d.y);
    if (len < 1) return [m];
    const u = { x: d.x / len, y: d.y / len };
    const mid = { x: (m.start.x + m.end.x) / 2, y: (m.start.y + m.end.y) / 2 };
    const n = { x: -u.y, y: u.x };
    const cut = holes.find((h) => {
      const off = h.map((q) => dot(n, { x: q.x - mid.x, y: q.y - mid.y }));
      return Math.min(...off) < 0 && Math.max(...off) > 0;
    });
    if (!cut) return [m];
    const ts = cut.map((q) => dot(u, { x: q.x - m.start.x, y: q.y - m.start.y }));
    const [a, b] = [Math.max(0, Math.min(...ts)), Math.min(len, Math.max(...ts))];
    if (b <= a) return [m];
    const p = (t: number) => ({
      x: m.start.x + u.x * t,
      y: m.start.y + u.y * t,
      z: m.start.z + ((m.end.z - m.start.z) * t) / len,
    });
    const parts: MemberSpec[] = [];
    if (a > 150) parts.push({ ...m, key: `${m.key}.0`, end: p(a), endCut: { kind: 'vertical' } });
    if (len - b > 150) parts.push({ ...m, key: `${m.key}.1`, start: p(b), startCut: { kind: 'vertical' } });
    return parts;
  });
}
