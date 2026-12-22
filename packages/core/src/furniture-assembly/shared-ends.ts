// Konce společného dílu po ose sestavy (A5d, akceptační list 6 a 8, Rozhodl Code A5d-3): poloha kusů a dílů
// po ose (od – do v mm), úchopy konců dílu a tažení konce – odsazení se přichytí k hranám kusů a stěn, jinak
// jde po 10 mm; konec na vlastní hraně kusu řady díl naváže na ten kus (Od / Do kusu, odsazení 0). Výsledek
// je jeden příkaz assembly.updateSharedPart. Osa = osa prvního člena (Rozhodl Code A5-2).
import { cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import { snapEdges } from '../cabinet/snap.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { orderedMembers } from './members.ts';
import { memberBox } from './shared-box.ts';
import { across, quarterTurn } from './row-sides.ts';
import {
  endAcross,
  endFrame,
  partOf,
  type EndFrame,
  type SharedEnd,
  type SharedPlace,
} from './shared-end-frame.ts';
import { assemblyAxis, rowMembers } from './shared-range.ts';
import { sharedParts } from './shared-follow.ts';
import type { FurnitureAssembly, SharedBinding } from './types.ts';

export { lengthwise, type SharedEnd } from './shared-end-frame.ts';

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

export interface SharedEndGrip {
  readonly end: SharedEnd;
  /** Bod úchopu v půdorysu (střed desky u konce řady). */
  readonly at: Vec2;
  /** Osa sestavy, po které se konec pohybuje (na kolmém rameni linky do L je to y). */
  readonly dir: 'x' | 'y';
  /** Směr ven z řady po ose `dir`. */
  readonly out: 1 | -1;
  /** Poloha konce po ose `dir` = kraj řady s odsazením; lišta na nožkách je za ním o zapuštění kratší. */
  readonly x: number;
  /** Poloha úchopu na druhé ose. */
  readonly across: number;
}

/** Úchopy obou konců dílu; díl bez délky po ose (krycí bok) žádné nemá. */
export function sharedEndGrips(m: Model, id: Id): SharedEndGrip[] {
  const p = partOf(m, id);
  if (!p) return [];
  return (['start', 'end'] as const).flatMap((end) => {
    const e = endFrame(m, p, end);
    if (!e) return [];
    const x = e.base + e.out * offsetOf(p.s, end);
    const across = endAcross(m, p, e, x);
    const at = e.dir === 'x' ? toPlan(p.axis, x, across) : toPlan(p.axis, across, x);
    return [{ end, at, dir: e.dir, out: e.out, x, across }];
  });
}

const offsetOf = (s: SharedBinding, end: SharedEnd) => (end === 'start' ? s.startOffset : s.endOffset);

/** Poloha bodu půdorysu po ose konce `end` (tah myší se promítne na osu – Rozhodl Code A5d-3). */
export function alongShared(m: Model, id: Id, at: Vec2, end: SharedEnd): number | null {
  const p = partOf(m, id);
  const e = p && endFrame(m, p, end);
  return p && e ? toLocal(p.axis, at)[e.dir] : null;
}

interface Edge {
  readonly x: number;
  readonly label: string;
  /** Kus, jehož vlastní hrana to je (začátek = levý bok, konec = pravý bok). */
  readonly member?: Id;
  readonly side?: SharedEnd;
}

/** Hrany se počítají jednou na model, díl a konec, ne při každém pohybu myši (riziko A5c-1). */
const edgeMemo = new WeakMap<Model, Map<string, Edge[]>>();

function edges(m: Model, p: SharedPlace, end: SharedEnd, f: EndFrame): Edge[] {
  let byId = edgeMemo.get(m);
  if (!byId) edgeMemo.set(m, (byId = new Map()));
  const key = `${p.c.id}|${end}`;
  let e = byId.get(key);
  if (!e) byId.set(key, (e = computeEdges(m, p, f)));
  return e;
}

/** Kusy sestavy stejně natočené jako řada, na které konec leží (rovná sestava = všechny). */
const peers = (m: Model, p: SharedPlace, e: EndFrame): Cabinet[] =>
  orderedMembers(m, p.a).filter((c) => {
    const t = quarterTurn(p.axis, cabinetFrame(m, c));
    return e.rows.rows.length === 1 || t === e.row.turn;
  });

const spanOn = (b: { x0: number; x1: number; y0: number; y1: number }, dir: 'x' | 'y') =>
  dir === 'x' ? ([b.x0, b.x1] as const) : ([b.y0, b.y1] as const);

/** Vnější okraj sestavy na straně konce dílu – od něj měří dočasná kóta konce (připomínka uživatele
 *  k A5d 3: kóta se nemá přepínat k bližší hraně skříňky). */
export function sharedOuter(m: Model, id: Id, end: SharedEnd): number | null {
  const p = partOf(m, id);
  const e = p && endFrame(m, p, end);
  if (!p || !e) return null;
  const spans = peers(m, p, e).map((c) => spanOn(memberBox(m, p.axis, c), e.dir));
  return e.out > 0 ? Math.max(...spans.map((x) => x[1])) : Math.min(...spans.map((x) => x[0]));
}

/** Hrany kusů a líce stěn, které protínají osu řady s koncem dílu (v soustavě sestavy). */
function computeEdges(m: Model, p: SharedPlace, e: EndFrame): Edge[] {
  // Začátek řady je na straně nižších souřadnic jen u řady otočené o 0 nebo 90°.
  const rising = e.row.turn < 2;
  const own = peers(m, p, e).flatMap((c): Edge[] => {
    const [lo, hi] = spanOn(memberBox(m, p.axis, c), e.dir);
    const label = `hrana ${c.mark}`;
    return [
      { x: lo, label, member: c.id, side: rising ? 'start' : 'end' },
      { x: hi, label, member: c.id, side: rising ? 'end' : 'start' },
    ];
  });
  const [c0, c1] = across(e.row.rect, e.side);
  const cabs = new Set(Object.keys(m.cabinets ?? {}));
  const cross = e.dir === 'x' ? 'y' : 'x';
  const walls = snapEdges(m, p.c.storeyId, cabs).flatMap((w): Edge[] => {
    const [a, b] = [toLocal(p.axis, w.a), toLocal(p.axis, w.b)];
    const on = Math.abs(b[e.dir] - a[e.dir]) < 1;
    const hit = on && Math.max(a[cross], b[cross]) >= c0 && Math.min(a[cross], b[cross]) <= c1;
    return hit ? [{ x: (a[e.dir] + b[e.dir]) / 2, label: 'líc stěny' }] : [];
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
  /** Nová poloha konce po jeho ose, odsazení taženého konce a délka řady, na které konec leží. */
  readonly x: number;
  /** Kraj řady, od kterého se odsazení měří. */
  readonly base: number;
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
function rebind(m: Model, p: SharedPlace, end: SharedEnd, e: Edge | null): Bound | null {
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
  const e0 = p && endFrame(m, p, end);
  if (!p || !e0) return null;
  const edge = !o.exact && !o.free ? nearest(edges(m, p, end, e0), x, o.tol) : null;
  const bound = rebind(m, p, end, edge);
  const { base, out, other } = endFrame(m, p, end, withBound(p.s, bound)) ?? e0;
  let at = edge ? edge.x : x;
  if (o.exact) at = (o.exact.field === 'offset' ? base : other) + out * o.exact.value;
  let offset = out * (at - base);
  // + 0: záporná nula by se v příkazu ukázala jako -0.
  offset = (edge || o.exact || o.free ? r(offset) : Math.round(offset / STEP) * STEP) + 0;
  at = base + out * offset;
  const length = r(out * (at - other));
  const params = {
    id,
    ...(bound && { [bound.key]: bound.id }),
    ...(end === 'start' ? { startOffset: offset } : { endOffset: offset }),
  };
  const error =
    length < MIN_SHARED_LENGTH ? `Díl by byl kratší než ${MIN_SHARED_LENGTH} mm – tah se nezapíše.` : null;
  return { params, x: at, base, offset, length, snap: edge && { x: edge.x, label: edge.label }, error };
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
