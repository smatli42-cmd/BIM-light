// Konce společného dílu po ose sestavy (A5d, akceptační list 6 a 8, Rozhodl Code A5d-3): poloha kusů a dílů
// po ose (od – do v mm), úchopy konců dílu a tažení konce – odsazení se přichytí k hranám kusů a stěn, jinak
// jde po 10 mm; konec na vlastní hraně kusu řady díl naváže na ten kus (Od / Do kusu, odsazení 0). Výsledek
// je jeden příkaz assembly.updateSharedPart. Osa = osa prvního člena (Rozhodl Code A5-2).
import { toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import { snapEdges } from '../cabinet/snap.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { orderedMembers } from './members.ts';
import { memberBox, rangeBox } from './shared-box.ts';
import { assemblyAxis, rangeMembers, rowMembers } from './shared-range.ts';
import { sharedParts } from './shared-follow.ts';
import type { FurnitureAssembly, SharedBinding } from './types.ts';

export type SharedEnd = 'start' | 'end';

/** Kus nebo díl po ose sestavy (mm od počátku osy, z od podlaží). */
export interface AxisSpan {
  readonly id: Id;
  readonly mark: string;
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Nejkratší díl po tažení konce (Rozhodl Code A5d-3). */
export const MIN_SHARED_LENGTH = 50;
/** Krok odsazení bez přichycení (mm). */
const STEP = 10;

const r = (v: number) => Math.round(v);

function span(m: Model, axis: CabinetFrame, c: Cabinet): AxisSpan {
  const b = memberBox(m, axis, c);
  return { id: c.id, mark: c.mark, x0: r(b.x0), x1: r(b.x1), z0: r(b.z0), z1: r(b.z1) };
}

/** Kusy (v pořadí označení) a společné díly po ose sestavy. */
export function assemblySpans(m: Model, a: FurnitureAssembly): { members: AxisSpan[]; shared: AxisSpan[] } {
  const axis = assemblyAxis(m, a);
  if (!axis) return { members: [], shared: [] };
  return {
    members: orderedMembers(m, a).map((c) => span(m, axis, c)),
    shared: sharedParts(m, a.id).map((c) => span(m, axis, c)),
  };
}

/** Díl, který má délku po ose (krycí bok vlevo / vpravo ji nemá). */
export const lengthwise = (s: SharedBinding): boolean => s.face !== 'left' && s.face !== 'right';

interface Part {
  readonly c: Cabinet;
  readonly s: SharedBinding;
  readonly a: FurnitureAssembly;
  readonly axis: CabinetFrame;
}

function partOf(m: Model, id: Id): Part | null {
  const c = m.cabinets?.[id];
  const s = c?.shared;
  const a = s && m.furnitureAssemblies?.[s.assemblyId];
  const axis = a && assemblyAxis(m, a);
  return c && s && a && axis && lengthwise(s) ? { c, s, a, axis } : null;
}

export interface SharedEndGrip {
  readonly end: SharedEnd;
  /** Bod úchopu v půdorysu (střed čela konce dílu). */
  readonly at: Vec2;
  /** Poloha konce po ose sestavy. */
  readonly x: number;
}

/** Úchopy obou konců dílu; díl bez délky po ose (krycí bok) žádné nemá. */
export function sharedEndGrips(m: Model, id: Id): SharedEndGrip[] {
  const p = partOf(m, id);
  if (!p) return [];
  const b = memberBox(m, p.axis, p.c);
  const y = (b.y0 + b.y1) / 2;
  return [
    { end: 'start', x: b.x0, at: toPlan(p.axis, b.x0, y) },
    { end: 'end', x: b.x1, at: toPlan(p.axis, b.x1, y) },
  ];
}

/** Poloha bodu půdorysu po ose sestavy dílu (tah myší se promítne na osu – Rozhodl Code A5d-3). */
export function alongShared(m: Model, id: Id, at: Vec2): number | null {
  const p = partOf(m, id);
  return p ? toLocal(p.axis, at).x : null;
}

interface Edge {
  readonly x: number;
  readonly label: string;
  /** Kus, jehož vlastní hrana to je (začátek = levý bok, konec = pravý bok). */
  readonly member?: Id;
  readonly side?: SharedEnd;
}

/** Hrany se počítají jednou na model a díl, ne při každém pohybu myši (riziko A5c-1). */
const edgeMemo = new WeakMap<Model, Map<Id, Edge[]>>();

function edges(m: Model, p: Part): Edge[] {
  let byId = edgeMemo.get(m);
  if (!byId) edgeMemo.set(m, (byId = new Map()));
  let e = byId.get(p.c.id);
  if (!e) byId.set(p.c.id, (e = computeEdges(m, p)));
  return e;
}

/** Vnější okraje sestavy po ose dílu (krajní hrany všech kusů) – od nich měří dočasné kóty konců dílu
 *  (připomínka uživatele k A5d 3: kóta se nemá přepínat k bližší hraně skříňky). */
export function sharedOuter(m: Model, id: Id): { readonly x0: number; readonly x1: number } | null {
  const p = partOf(m, id);
  const boxes = p ? orderedMembers(m, p.a).map((c) => memberBox(m, p.axis, c)) : [];
  if (!boxes.length) return null;
  return { x0: Math.min(...boxes.map((b) => b.x0)), x1: Math.max(...boxes.map((b) => b.x1)) };
}

/** Hrany kusů sestavy a líce stěn, které protínají osu dílu (v soustavě sestavy). */
function computeEdges(m: Model, p: Part): Edge[] {
  const own = orderedMembers(m, p.a).flatMap((c): Edge[] => {
    const b = memberBox(m, p.axis, c);
    const label = `hrana ${c.mark}`;
    return [
      { x: b.x0, label, member: c.id, side: 'start' },
      { x: b.x1, label, member: c.id, side: 'end' },
    ];
  });
  const box = memberBox(m, p.axis, p.c);
  const cabs = new Set(Object.keys(m.cabinets ?? {}));
  const walls = snapEdges(m, p.c.storeyId, cabs).flatMap((e): Edge[] => {
    const [a, b] = [toLocal(p.axis, e.a), toLocal(p.axis, e.b)];
    const across = Math.abs(b.x - a.x) < 1 && Math.max(a.y, b.y) >= box.y0 && Math.min(a.y, b.y) <= box.y1;
    return across ? [{ x: (a.x + b.x) / 2, label: 'líc stěny' }] : [];
  });
  return [...own, ...walls];
}

export interface SharedEndDrag {
  /** Parametry příkazu assembly.updateSharedPart. */
  readonly params: {
    readonly id: Id;
    readonly from?: Id | null;
    readonly to?: Id | null;
    readonly startOffset?: number;
    readonly endOffset?: number;
  };
  /** Nová poloha konce po ose, odsazení taženého konce a délka dílu. */
  readonly x: number;
  readonly offset: number;
  readonly length: number;
  readonly snap: { readonly x: number; readonly label: string } | null;
  /** Proč tah nejde (díl by byl kratší než 50 mm); pak se nic nezapíše. */
  readonly error: string | null;
}

export interface SharedEndInput {
  /** Dosah přichycení (mm). */
  readonly tol: number;
  /** Bez přichycení a bez kroku 10 mm (Alt). */
  readonly free?: boolean;
  /** Zadané číslo: odsazení taženého konce, nebo délka dílu (Tab přepne pole). */
  readonly exact?: { readonly field: 'offset' | 'length'; readonly value: number };
}

function nearest(list: readonly Edge[], x: number, tol: number): Edge | null {
  let best: Edge | null = null;
  for (const e of list)
    if (Math.abs(e.x - x) <= tol && (!best || Math.abs(e.x - x) < Math.abs(best.x - x))) best = e;
  return best;
}

interface Bound {
  readonly key: 'from' | 'to';
  /** Kus, na který se konec naváže; null = celá řada od kraje. */
  readonly id: Id | null;
}

/** Navázání na kus řady, pokud konec padl na jeho vlastní hranu a rozsah se neobrátí. */
function rebind(m: Model, p: Part, end: SharedEnd, e: Edge | null): Bound | null {
  if (!e?.member || e.side !== end) return null;
  const row = rowMembers(m, p.a, p.s.row).map((c) => c.id);
  const i = row.indexOf(e.member);
  if (i < 0) return null;
  const other = end === 'start' ? p.s.to : p.s.from;
  const j = other ? row.indexOf(other) : end === 'start' ? row.length - 1 : 0;
  if (end === 'start' ? i > j : i < j) return null;
  const edgeOfRow = end === 'start' ? i === 0 : i === row.length - 1;
  return { key: end === 'start' ? 'from' : 'to', id: edgeOfRow ? null : e.member };
}

function withBound(s: SharedBinding, b: Bound | null): SharedBinding {
  if (!b) return s;
  const { [b.key]: _old, ...rest } = s;
  return b.id ? { ...rest, [b.key]: b.id } : rest;
}

/** Konec dílu tažený na polohu `x` po ose (nebo zadané číslo): nové navázání, odsazení a délka. */
export function dragSharedEnd(
  m: Model,
  id: Id,
  end: SharedEnd,
  x: number,
  o: SharedEndInput,
): SharedEndDrag | null {
  const p = partOf(m, id);
  const rb0 = p && rangeBox(m, p.axis, rangeMembers(m, p.a, p.s));
  if (!p || !rb0) return null;
  const [xs, xe] = [rb0.x0 - p.s.startOffset, rb0.x1 + p.s.endOffset];
  const edge = !o.exact && !o.free ? nearest(edges(m, p), x, o.tol) : null;
  const bound = rebind(m, p, end, edge);
  const rb = rangeBox(m, p.axis, rangeMembers(m, p.a, withBound(p.s, bound))) ?? rb0;
  const base = end === 'start' ? rb.x0 : rb.x1;
  const sign = end === 'start' ? -1 : 1;
  let at = edge ? edge.x : x;
  if (o.exact)
    at =
      o.exact.field === 'offset'
        ? base + sign * o.exact.value
        : (end === 'start' ? xe : xs) + sign * o.exact.value;
  let offset = sign * (at - base);
  offset = edge || o.exact || o.free ? r(offset) : Math.round(offset / STEP) * STEP;
  at = base + sign * offset;
  const length = r(end === 'start' ? xe - at : at - xs);
  const params = {
    id,
    ...(bound && { [bound.key]: bound.id }),
    ...(end === 'start' ? { startOffset: offset } : { endOffset: offset }),
  };
  const error =
    length < MIN_SHARED_LENGTH ? `Díl by byl kratší než ${MIN_SHARED_LENGTH} mm – tah se nezapíše.` : null;
  return { params, x: at, offset, length, snap: edge && { x: edge.x, label: edge.label }, error };
}

/** Polohy kusů a dílů pro dotaz assembly.list (osa sestavy: od – do v mm). */
export function axisOf(m: Model, c: Cabinet): { x0: number; x1: number } | null {
  const a = c.shared ? m.furnitureAssemblies?.[c.shared.assemblyId] : null;
  const owner = a ?? Object.values(m.furnitureAssemblies ?? {}).find((x) => x.memberIds.includes(c.id));
  const axis = owner && assemblyAxis(m, owner);
  if (!axis) return null;
  const b = memberBox(m, axis, c);
  return { x0: r(b.x0), x1: r(b.x1) };
}
