// Zakrývání nábytku v půdorysu (zadání uživatele 2026-12-26, STAV-zakryvani-pudorys): co je v pohledu shora pod
// dílem jiného kusu, se nekreslí nebo je čárkovaně. Jedna funkce pro obrazovku, SVG, PDF i DXF – pracuje nad
// hotovými čarami skříní, předmětů a pracovních desek, výšky bere z jejich 3D těles.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { drawingPieces } from './atyp-focus.ts';
import { visibleFill } from './fills.ts';
import { pieceOf, type DrawnPiece } from './piece.ts';
import { lineRuns, type Over, type Rules } from './split.ts';
import { boxesMeet, boxOf, type CoverPart } from './types.ts';

type Line = Extract<Primitive, { kind: 'line' }>;

/** Čím a jak moc je kus v půdorysu zakrytý. */
export interface PieceCover {
  readonly piece: DrawnPiece;
  /** Délka čar kusu a z ní zakrytá část (mm). */
  readonly total: number;
  readonly hidden: number;
  /** Kusy, které ho zakrývají: délka zakrytých čar (mm). */
  readonly by: ReadonlyMap<Id, number>;
}

export interface CoveredFurniture {
  readonly primitives: Primitive[];
  readonly pieces: ReadonlyMap<Id, PieceCover>;
}

/** Značky otevírání, vysunutí a posuvu nejsou tvar nábytku: nezakrývají se (jako texty). */
const MARK = /^(otevírání|vysunutí|šipka|posun|nika) /;

const lengthOf = (points: readonly { x: number; y: number }[], closed: boolean) =>
  points.reduce((s, p, i) => {
    const q = points[i + 1] ?? (closed ? points[0] : undefined);
    return q ? s + Math.hypot(q.x - p.x, q.y - p.y) : s;
  }, 0);

/** Zakrytá hrana uvnitř kusu (dno pod stropem skříně, noha pod deskou) je už čárkovaná. */
function innerHidden(p: DrawnPiece): (l: Line) => boolean {
  const same = (a: Stroke | undefined, b: Stroke) => !!a && a.lineType === b.lineType && a.pen === b.pen;
  const own = p.g.item('cabinet.hidden')?.stroke;
  const seen = [p.g.item('cabinet.outline'), p.g.item('cabinet.boards')].some(
    (x) => own && same(x?.stroke, own),
  );
  return (l) =>
    l.source.role === 'předmět hidden' ||
    (!l.source.role.startsWith('předmět') && !seen && same(own, l.stroke));
}

const usable = (o: DrawnPiece): readonly CoverPart[] =>
  o.glassCovers ? o.parts() : o.parts().filter((x) => !x.glass);

const mayCover = (o: DrawnPiece, p: DrawnPiece): boolean =>
  o !== p && !o.dashed && o.rank >= p.rank && boxesMeet(o.box, p.box);

/** Kusy, které mohou zakrýt kus `p`, s díly v jeho obálce. */
function oversOf(p: DrawnPiece, near: readonly DrawnPiece[]): Over[] {
  return near.flatMap((o) => {
    const parts = usable(o).filter((x) => boxesMeet(x.box, p.box));
    return parts.length ? [{ piece: o, parts }] : [];
  });
}

interface Tally {
  total: number;
  hidden: number;
  by: Map<Id, number>;
}

function coverLine(l: Line, p: DrawnPiece, rules: Rules, tally: Tally, out: Primitive[]) {
  const box = boxOf(l.points);
  const near = rules.overs.flatMap((o) => {
    const parts = o.parts.filter((x) => boxesMeet(x.box, box));
    return parts.length ? [{ ...o, parts }] : [];
  });
  tally.total += lengthOf(l.points, l.closed);
  const runs = near.length ? lineRuns({ ...rules, overs: near }, l.points, l.closed) : [];
  if (runs.every((r) => r.by === null)) return void out.push(l);
  const covered = innerHidden(p)(l) ? undefined : p.g.item('furniture.covered')?.stroke;
  for (const r of runs) {
    const whole = runs.length === 1;
    const { points, closed } = whole ? l : { points: r.points, closed: false };
    if (r.by) {
      tally.hidden += lengthOf(points, closed);
      for (const [id, len] of r.under) tally.by.set(id, (tally.by.get(id) ?? 0) + len);
    }
    const stroke = r.by ? covered : l.stroke;
    if (stroke) out.push({ ...l, points, closed, stroke });
  }
}

/** Výplně značky: zakrývá vše, co je výš než vršek předmětu nebo má přednost. */
function coverFill(f: Extract<Primitive, { kind: 'fill' }>, p: DrawnPiece, rules: Rules): Primitive[] {
  const box = boxOf(f.polygon);
  const higher = rules.overs.flatMap((o) =>
    o.parts.filter((x) => boxesMeet(x.box, box) && (o.piece.rank > p.rank || x.top > rules.top + 0.5)),
  );
  return visibleFill(f, higher);
}

/** Horní kus čárkovaně: všechny jeho viditelné hrany čarou položky, vnitřní zakryté a výplně se vynechají. */
function asAbove(p: DrawnPiece, prims: readonly Primitive[]): Primitive[] {
  const stroke = p.g.item('furniture.above')?.stroke;
  const hides = innerHidden(p);
  // Kus nakreslený jen čárkovaně (vlastní šablona závěsné věci) nemá jinou čáru, kterou by byl vidět.
  const only = prims.every((x) => x.kind !== 'line' || hides(x));
  const inner = (x: Line) => !only && hides(x);
  return prims.flatMap((x) => {
    if (x.kind === 'fill') return [];
    if (x.kind !== 'line' || MARK.test(x.source.role)) return [x];
    return stroke && !inner(x) ? [{ ...x, stroke }] : [];
  });
}

interface Done extends Tally {
  readonly overs: readonly DrawnPiece[];
  readonly out: readonly Primitive[];
}
const DONE = new WeakMap<DrawnPiece, Done>();

function drawPiece(p: DrawnPiece, prims: readonly Primitive[], overs: readonly Over[], tally: Tally) {
  const own = overs.length ? p.parts() : [];
  const top = own.reduce((a, x) => Math.max(a, x.top), -Infinity);
  const rules: Rules = { rank: p.rank, own, top, overs };
  const out: Primitive[] = [];
  for (const x of p.dashed ? asAbove(p, prims) : prims) {
    if (x.kind === 'line' && !MARK.test(x.source.role)) coverLine(x, p, rules, tally, out);
    else if (x.kind === 'fill' && overs.length) out.push(...coverFill(x, p, rules));
    else out.push(x);
  }
  return out;
}

/** Čáry kusu po zakrytí; stejný kus se stejnými kusy nad sebou se nepočítá znovu. */
function coverPiece(p: DrawnPiece, prims: readonly Primitive[], all: readonly DrawnPiece[]): Done {
  const near = p.above === 'none' ? [] : all.filter((o) => mayCover(o, p));
  const old = DONE.get(p);
  if (old && old.overs.length === near.length && near.every((o, i) => o === old.overs[i])) return old;
  const tally: Tally = { total: 0, hidden: 0, by: new Map() };
  const out = p.above === 'none' ? [] : drawPiece(p, prims, oversOf(p, near), tally);
  const done = { ...tally, overs: near, out };
  DONE.set(p, done);
  return done;
}

/** Kresba nábytku podlaží se zakrytím podle výšky; `prims` = čáry skříní, předmětů a pracovních desek. */
export function coverFurniture(m: Model, view: View, prims: readonly Primitive[]): CoveredFurniture {
  const byId = new Map<Id, Primitive[]>();
  const loose: Primitive[] = [];
  for (const p of prims) {
    const id = p.source.elementId;
    const list = id === undefined ? loose : (byId.get(id) ?? []);
    if (id !== undefined && !list.length) byId.set(id, list);
    list.push(p);
  }
  const focus = drawingPieces(m, view.id);
  const drawn = [...byId].flatMap(([id, list]) => {
    const piece = pieceOf(m, view, id, list, focus.has(id));
    if (!piece) loose.push(...list);
    return piece ? [{ piece, list }] : [];
  });
  const all = drawn.flatMap(({ piece }) => (piece.above === 'none' ? [] : [piece]));
  const pieces = new Map<Id, PieceCover>();
  const out = drawn.flatMap(({ piece, list }) => {
    const { total, hidden, by, out } = coverPiece(piece, list, all);
    pieces.set(piece.id, { piece, total, hidden, by });
    return out;
  });
  // Výplně značek pod všemi čarami, ať nižší značka nepřekryje obrys kusu nakresleného dřív.
  const fills = out.filter((x) => x.kind === 'fill');
  const primitives = fills.length ? [...fills, ...out.filter((x) => x.kind !== 'fill')] : out;
  return { primitives: loose.length ? [...primitives, ...loose] : primitives, pieces };
}
