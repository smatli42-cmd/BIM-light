// Výřez střechy zdola nad kaslíkem v lomu: její sádrokarton a parozábrana jdou po kaslíku a rovném podhledu, izolace s krokvemi
// začne až nad nimi. Krytina a vrstvy pod ní zůstanou celé, zvenku není nic vidět.
import type { HalfSpace } from '../slab-roof/joint.ts';
import { clipPrismExact, type LayerPrism } from '../slab-roof/clip.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { readValue } from '../memo/read-value.ts';
import { joinRank } from '../join-priority/rank.ts';
import type { Model } from '../model/types.ts';
import { roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { steepOf, type ZPlane } from '../wall-roof/underside.ts';
import { half } from './half.ts';
import type { BoxFrame } from './hull.ts';
import { hasBoxes } from './plain.ts';
import { boxSteps, OUT, SIDES } from './reach.ts';
import type { BoxSide } from './sides.ts';
import { solvedBoxes, type BoxSolved, type BoxSpan } from './solve.ts';
import { claddingOf } from './surfaces.ts';
import { cuttingWalls, type CuttingWall } from './wall-cut.ts';

/** Co z vrstev `from`–`to` (bez poslední) zmizí: průnik poloprostorů. */
interface RoofCut {
  readonly from: number;
  readonly to: number;
  readonly inside: readonly HalfSpace[];
  /** Dno kaslíku a tloušťka obložení: kde je líc střechy pod dnem, kaslík leží nad ním a nic neřeže. */
  readonly bottom: number;
  readonly deep: number;
}
type Shape = Omit<RoofCut, 'bottom' | 'deep'>;

const flip = (h: HalfSpace): HalfSpace => ({ n: { x: -h.n.x, y: -h.n.y, z: -h.n.z }, k: -h.k });
const below = (z: number): HalfSpace => ({ n: { x: 0, y: 0, z: -1 }, k: -z });
const along = ({ o, t }: BoxFrame, s: number): HalfSpace => ({
  n: { x: t.x, y: t.y, z: 0 },
  k: o.x * t.x + o.y * t.y + s,
});
/** Napříč od `x` doprava (`way` 1), nebo doleva. */
const across = ({ o, r }: BoxFrame, x: number, way: 1 | -1): HalfSpace => {
  const h = { n: { x: r.x, y: r.y, z: 0 }, k: o.x * r.x + o.y * r.y + x };
  return way > 0 ? h : flip(h);
};

/** Pokos dna se šikminou: vrstvy střechy zůstanou za rovinou přes zlom, obložení kaslíku před ní. */
function miter(f: BoxFrame, e: BoxSide, zb: number, out: 1 | -1): HalfSpace {
  const flat = across(f, e.x, out > 0 ? -1 : 1);
  const h = e.surface?.of === 'roof' ? half(e.tilt) : 0;
  return { n: { ...flat.n, z: h }, k: flat.k + h * zb };
}

/** O kolik za zlom sahá šikmý konec obložení střechy (mm). */
const BACK = 100;
type Side = keyof typeof OUT;

function spanCuts(b: BoxSolved, p: BoxSpan, clad: { count: number; deep: number }, core: number): Shape[] {
  const [f, zb, t] = [b.hull.frame, b.bottom, b.thickness];
  const length = [along(f, p.s0), flip(along(f, p.s1))];
  const onSlope = (e: BoxSide) => e.join === 'slope' && !e.face;
  const top = Math.max(zb, ...SIDES.map((k) => p[k]).flatMap((e) => (e.face && e.surface ? [e.top] : [])));
  /** Mez kaslíku na straně: pokos se šikminou, jinak hrana posunutá o `by` dovnitř. */
  const edge = (k: Side, at: (e: BoxSide) => number) => {
    const e = p[k];
    return onSlope(e) ? miter(f, e, zb, OUT[k]) : across(f, at(e), OUT[k] > 0 ? -1 : 1);
  };
  const inner = (k: Side) => (e: BoxSide) => e.x - OUT[k] * (e.face ? t : 0);
  // Obložení střechy končí ve zlomu šikmo, jeho zbytek za ním zmizí taky.
  const whole = SIDES.map((k) => edge(k, (e) => (e.from === null ? e.x : e.from + OUT[k] * BACK)));
  const out: Shape[] = [
    // Obložení střechy: všude, kde ho nahradí kaslík a protažený podhled.
    { from: 0, to: clad.count, inside: [...length, ...whole, below(top + clad.deep + 1)] },
    // Místo pro desku dna.
    {
      ...{ from: clad.count, to: core },
      inside: [...length, ...SIDES.map((k) => edge(k, inner(k))), below(zb + t)],
    },
  ];
  // Protažený podhled a deska čela: izolace začne nad nimi.
  for (const k of SIDES) {
    const e = p[k];
    if (e.join !== 'flat' || !e.face) continue;
    const bounds = [across(f, e.from ?? e.x, OUT[k] > 0 ? -1 : 1), across(f, inner(k)(e), OUT[k])];
    out.push({ from: clad.count, to: core, inside: [...length, ...bounds, below(e.top + t)] });
  }
  return out;
}

/** Příčky mezi rovným podhledem a čelem kaslíku: vrstvy střechy v nich nejsou (wall-cut.ts). */
function wallCuts(
  b: BoxSolved,
  p: BoxSpan,
  walls: readonly CuttingWall[],
  ranks: readonly number[],
): Shape[] {
  const f = b.hull.frame;
  return SIDES.flatMap((k) => {
    const from = p[k].from ?? p[k].fold;
    if (from === undefined || !p[k].face) return [];
    const zone = [
      ...[along(f, p.s0), flip(along(f, p.s1))],
      ...[across(f, p[k].x, OUT[k]), across(f, from + OUT[k] * BACK, OUT[k] > 0 ? -1 : 1)],
    ];
    return walls.flatMap((w) =>
      ranks.flatMap((rank, i) =>
        rank > w.core ? [] : w.parts.map((part) => ({ from: i, to: i + 1, inside: [...zone, ...part] })),
      ),
    );
  });
}

/** Příčné čelo v místě, kde se kaslík rozšíří; pod samotnou šikminou zůstane izolace celá jako u konce. */
function stepCuts(b: BoxSolved, core: number, clad: number): Shape[] {
  const [f, t] = [b.hull.frame, b.thickness];
  return boxSteps(b).flatMap(({ side, s, way, narrow, wide }): Shape[] => {
    if (!narrow.face || (narrow.join === 'slope' && wide.join === 'slope')) return [];
    const [a, z] = way > 0 ? [s, s + t] : [s - t, s];
    const inside = [
      ...[along(f, a), flip(along(f, z))],
      ...[across(f, narrow.x - OUT[side] * t, OUT[side]), across(f, wide.x, OUT[side] > 0 ? -1 : 1)],
      below(narrow.top + t),
    ];
    return [{ from: clad, to: core, inside }];
  });
}

/** Čelo na konci kaslíku. */
function capCuts(b: BoxSolved, core: number, clad: number): Shape[] {
  const { hull, thickness: t, spans, caps } = b;
  const f = hull.frame;
  const [first, last] = [spans[0], spans.at(-1)];
  const cap = (p: BoxSpan, s0: number, s1: number): Shape => ({
    ...{ from: clad, to: core },
    inside: [
      ...[along(f, s0), flip(along(f, s1)), across(f, p.left.x, 1), across(f, p.right.x, -1)],
      below(Math.max(p.left.top, p.right.top) + t),
    ],
  });
  // Pod samotnou šikminou sahá čelo jen k jejímu obložení, izolace nad ním zůstane.
  const flat = (p: BoxSpan | undefined) => p && SIDES.some((k) => p[k].join !== 'slope');
  return [
    ...(caps.start && first && flat(first) ? [cap(first, first.s0, first.s0 + t)] : []),
    ...(caps.end && last && flat(last) ? [cap(last, last.s1 - t, last.s1)] : []),
  ];
}

const compute = modelMemo(
  (roofId: Id) => roofId,
  (m, roofId: Id): RoofCut[] => {
    const roof = m.elements[roofId];
    if (roof?.category !== 'roof' || roof.variant.kind !== 'main') return [];
    const layers = roofLayers(m, roof);
    const count = claddingOf(m, layers).layers.length;
    // Od nosné vrstvy (krokve s izolací) výš už jsou jen vrstvy krytiny.
    const core = layers.reduce((n, l, i) => (l.function === 'core' ? i + 1 : n), 0) || count;
    const thick = layers.slice(0, count).reduce((a, l) => a + l.thickness, 0);
    const walls = cuttingWalls(m, roof.status);
    const ranks = layers.slice(0, core).map((l) => joinRank(m, l.materialId));
    return solvedBoxes(m)
      .filter((b) => b.box.variant.kind === 'main' && canJoinStatus(b.box.status, roof.status))
      .flatMap((b) => {
        const own = b.spans.flatMap((p) => [p.left, p.right]).find((e) => e.surface?.id === roofId);
        const deep = thick * (own?.surface ? steepOf(own.surface.plane) : 1);
        const cuts = [
          ...b.spans.flatMap((p) => spanCuts(b, p, { count, deep }, core)),
          ...capCuts(b, core, count),
          ...stepCuts(b, core, count),
          ...b.spans.flatMap((p) => wallCuts(b, p, walls, ranks)),
        ];
        return cuts.map((c): RoofCut => ({ ...c, bottom: b.bottom, deep }));
      })
      .filter((c) => c.to > c.from);
  },
  40,
);

/** Výřezy střechy zdola; prázdné = žádný kaslík do ní nesahá. */
export const boxRoofCuts = (m: Model, roofId: Id): readonly RoofCut[] =>
  hasBoxes(m) ? readValue(m, `boxRoofCuts/${roofId}`, (x) => compute(x, roofId)) : [];

/** Těleso bez průniku poloprostorů; co do něj nesahá, zůstane beze změny. */
function carved<T extends LayerPrism>(s: T, hs: readonly HalfSpace[]): T[] {
  const kept: T[] = [];
  let inside: T[] = [s];
  for (const h of hs) {
    const next: T[] = [];
    for (const x of inside) {
      kept.push(...clipPrismExact(x, flip(h)).map((p) => ({ ...s, ...p })));
      next.push(...clipPrismExact(x, h).map((p) => ({ ...s, ...p })));
    }
    if (!next.length) return [s];
    inside = next;
  }
  return kept;
}

/** Půdorys, kde je spodní líc střechy výš než dno kaslíku; prázdné = všude (vodorovná střecha). */
function overBox(p: ZPlane, c: RoofCut): HalfSpace[] {
  // Pokos dna se šikminou sahá o tloušťku obložení níž.
  const least = c.bottom - c.deep - 1;
  return Math.hypot(p.a, p.b) < 1e-3 ? [] : [{ n: { x: p.a, y: p.b, z: 0 }, k: least - p.c }];
}

/** Tělesa vrstvy střechy bez místa pro kaslíky a protažený podhled. */
export const cutRoofByBoxes = <T extends LayerPrism & { readonly layer: number }>(
  cuts: readonly RoofCut[],
  s: T,
  face: ZPlane | null,
): T[] =>
  cuts
    .filter((c) => s.layer >= c.from && s.layer < c.to)
    .reduce<T[]>(
      (list, c) => list.flatMap((x) => carved(x, [...c.inside, ...(face ? overBox(face, c) : [])])),
      [s],
    );

export const roofHasBoxes = (m: Model, roof: Roof): boolean => boxRoofCuts(m, roof.id).length > 0;
