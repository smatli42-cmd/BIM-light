// Editor sestavy (A5d, akceptační list 2, 3, 7): dílce všech kusů a společných dílů v soustavě sestavy (osa x po
// čele prvního člena, y dozadu, z od podlaží) – z nich web kreslí čelo, půdorys a řez celé sestavy. Kusy mimo
// osu (roh L) se vezmou obálkou dílce v soustavě sestavy.
import { undersideOf } from '../board-job/underside.ts';
import {
  boardBox,
  cabinetBox,
  cabinetFrame,
  toLocal,
  toPlan,
  type CabinetFrame,
  type LocalBox,
} from '../cabinet/frame.ts';
import { LEG_PREFIX, legBox } from '../cabinet/leg-solids.ts';
import { cabinetLegs } from '../cabinet/leg-clear.ts';
import { profilePartSolids } from '../cabinet/profile-part-solids.ts';
import type { BoardRole, Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { membersByAxis } from './members.ts';
import { sharedParts } from './shared-follow.ts';
import { assemblyAxis } from './shared-range.ts';
import type { FurnitureAssembly } from './types.ts';

/** Kvádr v soustavě sestavy (mm). */
export interface AxisBox {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly z0: number;
  readonly z1: number;
}

export interface AxisBoard extends AxisBox {
  readonly id: string;
  readonly role: BoardRole;
}

/** Kus nebo společný díl sestavy v její soustavě. */
export interface AssemblyPiece {
  readonly id: Id;
  readonly mark: string;
  readonly name: string;
  readonly shared: boolean;
  /** Lokální počátek skříně po ose sestavy a výška spodku nad podlažím. */
  readonly x: number;
  readonly z: number;
  /** Osa x skříně jde po ose sestavy (rovná řada); jinak je kus natočený. */
  readonly along: boolean;
  /** Obálka kusu. */
  readonly box: AxisBox;
  readonly boards: readonly AxisBoard[];
  /** Nožky kusu (navrh-nozky): za soklovou lištou, vidět v řezu a kde lišta není; u stolu podnož. */
  readonly legs: readonly AxisBox[];
}

export interface AssemblyView {
  readonly pieces: readonly AssemblyPiece[];
  /** Obálka všech kusů a dílů; prázdná sestava = null. */
  readonly box: AxisBox | null;
}

function axisBox(m: Model, axis: CabinetFrame, c: Cabinet, k: LocalBox): AxisBox {
  const f = cabinetFrame(m, c);
  const pts = [
    [k.x, k.y],
    [k.x + k.dx, k.y],
    [k.x + k.dx, k.y + k.dy],
    [k.x, k.y + k.dy],
  ].map(([x, y]) => toLocal(axis, toPlan(f, x as number, y as number)));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const z0 = c.elevation + k.z;
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
    z0,
    z1: z0 + k.dz,
  };
}

/** Obálka kvádrů; žádný = null. */
export function boxUnion(list: readonly AxisBox[]): AxisBox | null {
  if (!list.length) return null;
  const lo = (f: (b: AxisBox) => number) => Math.min(...list.map(f));
  const hi = (f: (b: AxisBox) => number) => Math.max(...list.map(f));
  return {
    x0: lo((b) => b.x0),
    x1: hi((b) => b.x1),
    y0: lo((b) => b.y0),
    y1: hi((b) => b.y1),
    z0: lo((b) => b.z0),
    z1: hi((b) => b.z1),
  };
}

/** Podnož stolu (nohy a rám z profilů): obálka každého úseku v soustavě sestavy. */
function tableBars(m: Model, axis: CabinetFrame, c: Cabinet): AxisBox[] {
  const ground = m.storeys[c.storeyId]?.elevation ?? 0;
  const bars = new Map<string, AxisBox[]>();
  for (const x of profilePartSolids(m, c)) {
    const at = x.faces.flat().map((q) => ({ ...toLocal(axis, q), z: q.z - ground }));
    const own = at.map((q) => ({ x0: q.x, x1: q.x, y0: q.y, y1: q.y, z0: q.z, z1: q.z }));
    bars.set(x.boardId, [...(bars.get(x.boardId) ?? []), ...own]);
  }
  return [...bars.values()].flatMap((list) => boxUnion(list) ?? []);
}

function piece(m: Model, axis: CabinetFrame, c: Cabinet, shared: boolean): AssemblyPiece | null {
  const boards = c.boards.map((b) => ({ id: b.id, role: b.role, ...axisBox(m, axis, c, boardBox(b)) }));
  // Místo pro myčku patří kusu celé, i když má jen čelo a sokl (nebo nic).
  const all = c.corpus?.bay ? axisBox(m, axis, c, cabinetBox(c)) : boxUnion(boards);
  if (!all) return null;
  // Kus na nohách nebo kolečkách sahá až na podlahu.
  const box = { ...all, z0: Math.min(all.z0, c.elevation - (undersideOf(c)?.height ?? 0)) };
  const f = cabinetFrame(m, c);
  const along = f.ex.x * axis.ex.x + f.ex.y * axis.ex.y > 0.999;
  const x = toLocal(axis, f.origin).x;
  const feet = (cabinetLegs(m, c)?.points ?? []).flatMap((_, i) => {
    const k = legBox(m, c, `${LEG_PREFIX}${i + 1}`);
    return k ? [axisBox(m, axis, c, k)] : [];
  });
  const legs = c.table ? [...feet, ...tableBars(m, axis, c)] : feet;
  return { id: c.id, mark: c.mark, name: c.name, shared, x, z: c.elevation, along, box, boards, legs };
}

/** Kusy (pořadí zleva doprava) a společné díly sestavy v její soustavě. */
/** Zobrazení se počítá jednou na model a sestavu (tah konce překresluje okno, riziko A5c-1). */
const viewMemo = new WeakMap<Model, Map<FurnitureAssembly, AssemblyView>>();

export function assemblyView(m: Model, a: FurnitureAssembly): AssemblyView {
  let byA = viewMemo.get(m);
  if (!byA) viewMemo.set(m, (byA = new Map()));
  let v = byA.get(a);
  if (!v) byA.set(a, (v = computeView(m, a)));
  return v;
}

function computeView(m: Model, a: FurnitureAssembly): AssemblyView {
  const axis = assemblyAxis(m, a);
  if (!axis) return { pieces: [], box: null };
  const pieces = [
    ...membersByAxis(m, a).map((c) => piece(m, axis, c, false)),
    ...sharedParts(m, a.id).map((c) => piece(m, axis, c, true)),
  ].filter((p): p is AssemblyPiece => !!p);
  return { pieces, box: boxUnion(pieces.map((p) => p.box)) };
}

/** Kusy a díly, které protíná svislý řez kolmo na osu v místě `x`. */
export const piecesAt = (v: AssemblyView, x: number): AssemblyPiece[] =>
  v.pieces.filter((p) => p.box.x0 < x && p.box.x1 > x);
