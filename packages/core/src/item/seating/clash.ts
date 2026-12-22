// Kolize osazeného předmětu se skříňkou (zadání uživatele 2026-12-22): část kusu pod lícem desky proti dílcům
// a kování skříní téhož podlaží – zásuvka, police, strop, bok. Jen čte model a upozorňuje, nikdy nebrání (jako
// kolize nábytku v cabinet/clash.ts). Dílec, na kterém kus leží, kolize není – má v sobě otvor.
import { intersectPolys, polygonsArea, type PlanePolygon } from '../../covering/polygon.ts';
import { cabinetSolids, type CabinetSolid } from '../../cabinet/solids.ts';
import { cabinetSolidPlans } from '../../cabinet/part-clash.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { signedArea } from '../../slab/geometry.ts';
import { boxesMeet, boxOfPts, hull, type SolidPlan } from '../../stair/clash-geom.ts';
import { itemFrame, itemShape, itemToPlan, type ItemFrame } from '../frame.ts';
import { typeFunction } from '../functions.ts';
import { faceOf } from '../mount-types.ts';
import type { Item, ItemShape } from '../types.ts';
import { boxLayer, boxRange } from './layers.ts';
import { faceHeight } from './shape.ts';

export interface SeatingClash {
  readonly itemId: Id;
  readonly cabinetId: Id;
  /** Dílce a kování, do kterých kus zasahuje. */
  readonly parts: readonly string[];
  /** Největší svislý průnik (mm) a místo v půdorysu. */
  readonly depth: number;
  readonly at: Vec2;
  readonly message: string;
}

/** Dotyk do 2 mm a průnik menší než 1 cm² kolize není. */
const TOL = 2;
const MIN_AREA = 100;
/** Nosné lišty skříňky pod dřez se u vany běžně vykrojí – hlásí se až zásah do víc než poloviny lišty (mm). */
const RAIL_NOTCH = 50;

const ccw = (r: Vec2[]) => (signedArea(r) < 0 ? r.reverse() : r);

interface Sunk {
  readonly it: Item;
  readonly s: ItemShape;
  readonly f: ItemFrame;
  readonly face: number;
}

/** Kus na horním líci s tělesem pod lícem; elektro přístroje se nehlídají (čekají na vlastní zadání). */
function sunkPart(m: Model, it: Item): Sunk | null {
  if (faceOf(it)?.side !== 'top' || it.status === 'demolished' || it.variant.kind !== 'main') return null;
  const type = m.itemTypes?.[it.typeId];
  if (!type || typeFunction(type) === 'electrical') return null;
  const s = itemShape(m, it);
  if (!s) return null;
  const face = faceHeight(s);
  if (!s.boxes.some((b) => b.dz > 0 && b.z < face - TOL)) return null;
  return { it, s, f: itemFrame(m, it, s.width), face };
}

const toPlanPolygons = (f: ItemFrame, ps: readonly PlanePolygon[]): PlanePolygon[] =>
  ps.map((p) => ({
    outer: ccw(p.outer.map((q) => itemToPlan(f, q.x, q.y))),
    holes: p.holes.map((h) => ccw(h.map((q) => itemToPlan(f, q.x, q.y))).reverse()),
  }));

/** Průnik kusu pod lícem s jedním tělesem skříně. */
function hit(a: Sunk, b: SolidPlan, tol: number): { depth: number; at: Vec2 } | null {
  const [lo, hi] = [b.z0 - a.f.z0, Math.min(b.z1 - a.f.z0, a.face)];
  let best: { depth: number; at: Vec2 } | null = null;
  for (const x of a.s.boxes) {
    const r = boxRange(x);
    const depth = Math.min(hi, r.hi) - Math.max(lo, r.lo);
    if (depth <= TOL || depth <= (best?.depth ?? 0)) continue;
    const layer = toPlanPolygons(a.f, boxLayer(x, { lo: lo + 1, hi: hi - 1 }));
    const both = intersectPolys(layer, [{ outer: b.hull, holes: [] }]);
    const [first] = both;
    if (!first || polygonsArea(both) < MIN_AREA) continue;
    const k = boxOfPts(first.outer);
    if (Math.min(k.max.x - k.min.x, k.max.y - k.min.y) <= tol) continue;
    best = { depth, at: { x: (k.min.x + k.max.x) / 2, y: (k.min.y + k.max.y) / 2 } };
  }
  return best;
}

const boardOf = (b: SolidPlan) => (b.solid as { boardId?: string }).boardId ?? '';

/**
 * Korpus zásuvky jako plný objem: mísa ponořená dovnitř se stěn nedotýká, ale zásuvka by nešla vysunout.
 * Dílce jedné zásuvky mají společný začátek klíče gen (drawer:<přihrádka>:<pořadí>).
 */
function withDrawerVolumes(c: Cabinet, solids: readonly SolidPlan[]): SolidPlan[] {
  const drawers = new Map<string, SolidPlan>();
  const rest: SolidPlan[] = [];
  for (const b of solids) {
    const board = c.boards.find((x) => x.id === boardOf(b));
    const key = board?.role === 'drawerBox' && board.gen?.split(':').slice(0, -1).join(':');
    if (!key) {
      rest.push(b);
      continue;
    }
    const a = drawers.get(key) ?? b;
    const h = hull([...a.hull, ...b.hull]);
    const box = boxOfPts(h);
    drawers.set(key, { solid: a.solid, hull: h, box, z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1) });
  }
  return [...rest, ...drawers.values()];
}

/** Obálky skříně podle jejích těles (drží je mezipaměť modelu) – info box se překresluje s každým pohybem myši. */
const planCache = new WeakMap<readonly CabinetSolid[], SolidPlan[]>();

function plansOf(c: Cabinet, solids: readonly CabinetSolid[]): SolidPlan[] {
  const now = planCache.get(solids) ?? withDrawerVolumes(c, solids.flatMap(cabinetSolidPlans));
  planCache.set(solids, now);
  return now;
}

const FITTINGS: readonly (readonly [string, string])[] = [
  ['handle:', 'úchytka'],
  ['rail:', 'šatní tyč'],
  ['fit:', 'kování'],
  ['base:', 'podnož'],
  ['cover', 'zaklopení'],
];

/** Název dílce; u zásuvky celá zásuvka („zásuvka 3“), ne její bočnice. */
function partName(c: Cabinet, boardId: string): string {
  const b = c.boards.find((x) => x.id === boardId);
  const name = b?.role === 'drawerBox' ? b.name?.split(' – ')[0] : b?.name;
  return name ?? FITTINGS.find(([k]) => boardId.startsWith(k))?.[1] ?? 'dílec';
}

/** Rada k opravě podle toho, do čeho kus naráží. */
function advice(c: Cabinet, boardIds: readonly string[]): string {
  const hitBoards = c.boards.filter((b) => boardIds.includes(b.id));
  if (hitBoards.some((b) => b.gen === 'top')) return ' – skříňce nastav nahoře lišty místo stropu';
  if (hitBoards.some((b) => b.role === 'drawerBox')) return ' – zkrať nebo sniž zásuvku';
  return '';
}

function clashOf(m: Model, a: Sunk, c: Cabinet, solids: readonly SolidPlan[]): SeatingClash | null {
  const host = faceOf(a.it)?.host;
  const own = host && 'board' in host && host.board[0] === c.id ? host.board[1] : null;
  const outline = boxOfPts(
    [
      [0, 0],
      [a.s.width, 0],
      [a.s.width, a.s.depth],
      [0, a.s.depth],
    ].map(([x, y]) => itemToPlan(a.f, x as number, y as number)),
  );
  const hits = solids.flatMap((b) => {
    const boardId = boardOf(b);
    if (boardId === own || !boxesMeet(b.box, outline)) return [];
    const rail = c.boards.find((x) => x.id === boardId)?.gen?.startsWith('top-rail');
    const h = hit(a, b, rail ? RAIL_NOTCH : TOL);
    return h ? [{ ...h, boardId }] : [];
  });
  const [first, ...rest] = hits;
  if (!first) return null;
  const worst = rest.reduce((p, q) => (q.depth > p.depth ? q : p), first);
  const parts = [...new Set(hits.map((h) => partName(c, h.boardId)))];
  const type = m.itemTypes[a.it.typeId];
  const who = `${type?.name ?? 'Předmět'} ${a.it.mark ?? type?.mark ?? ''}`.trim();
  const more = parts.length > 3 ? ` a další ${parts.length - 3}` : '';
  return {
    itemId: a.it.id,
    cabinetId: c.id,
    parts,
    depth: Math.round(worst.depth),
    at: worst.at,
    message:
      `${who} pod deskou naráží do skříňky ${c.mark || c.name || c.id}: ${parts.slice(0, 3).join(', ')}${more}` +
      advice(
        c,
        hits.map((h) => h.boardId),
      ),
  };
}

/** Kolize osazených předmětů se skříňkami (volitelně jen podlaží nebo jen jeden kus). */
export function seatingClashes(
  m: Model,
  opts: { storeyId?: Id | undefined; itemId?: Id | undefined } = {},
): SeatingClash[] {
  const plans = new Map<Id, SolidPlan[]>();
  const solidsOf = (c: Cabinet) => {
    const old = plans.get(c.id);
    if (old) return old;
    const now = plansOf(c, cabinetSolids(m, c));
    plans.set(c.id, now);
    return now;
  };
  return Object.values(m.items ?? {})
    .filter(
      (it) => (!opts.storeyId || it.storeyId === opts.storeyId) && (!opts.itemId || it.id === opts.itemId),
    )
    .flatMap((it) => {
      const a = sunkPart(m, it);
      if (!a) return [];
      return Object.values(m.cabinets ?? {})
        .filter((c) => c.storeyId === it.storeyId && c.variant.kind === 'main' && c.status !== 'demolished')
        .flatMap((c) => clashOf(m, a, c, solidsOf(c)) ?? []);
    });
}
