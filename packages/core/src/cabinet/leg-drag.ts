// Tahy a dočasné kóty nožek a soklové lišty v editoru skříně (navrh-nozky 3.7): tah nožky mění odsazení od
// boku a od čela (zad) pro všechny nožky souměrně, tah lišty její zapuštění za líc čel. Přichycení k pravidlu
// (výchozí hodnoty), jinak po 5 mm; volně (Alt, zadané číslo) po 1 mm.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { EditorDim, EditorDimTarget } from './editor-spaces.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { isLegId, LEG_PREFIX, legBox } from './leg-solids.ts';
import { cabinetLegs } from './leg-clear.ts';
import { corpusFace, frontFace, isLegs, LEG_DEFAULTS, legFrontOf, type LegPoint } from './legs.ts';
import type { Board, Cabinet, CabinetDimView } from './types.ts';
import { viewMap } from './user-dims.ts';

/** Co číslo kóty nožek mění (klíče cabinet.setCorpus › legs). */
export type LegDimKey = 'side' | 'front' | 'rear' | 'setback';

export const MAX_SETBACK = 150;
/** Nejvyšší odsazení nožky, které příkaz přijme. */
export const MAX_INSET = 400;
const STEP = 5;

/** Vlastní soklová lišta skříně na nožkách (pod společným soklem ji skříň nemá). */
export const plinthRail = (c: Cabinet): Board | null =>
  (isLegs(c.corpus) && c.boards.find((b) => b.gen === 'plinth')) || null;

const inBox = (k: LocalBox, view: CabinetDimView, p: Vec2, tol: number) => {
  const [u, du] = view === 'section' ? [k.y, k.dy] : [k.x, k.dx];
  const [v, dv] = view === 'plan' ? [k.y, k.dy] : [k.z, k.dz];
  return p.x >= u - tol && p.x <= u + du + tol && p.y >= v - tol && p.y <= v + dv + tol;
};

/** Nožka (`leg:<pořadí>`) pod bodem pohledu ve vlastní soustavě skříně, null = žádná. */
export function legAt(m: Model, c: Cabinet, view: CabinetDimView, p: Vec2, tol: number): string | null {
  const ids = (cabinetLegs(m, c)?.points ?? []).map((_, i) => `${LEG_PREFIX}${i + 1}`);
  return ids.find((id) => inBox(legBox(m, c, id) as LocalBox, view, p, tol)) ?? null;
}

/** Je pod bodem řezu nebo půdorysu vlastní soklová lišta? Na čele se zapuštění táhnout nedá. */
export function plinthRailAt(c: Cabinet, view: CabinetDimView, p: Vec2, tol: number): boolean {
  const b = view === 'front' ? null : plinthRail(c);
  return !!b && inBox(boardBox(b), view, p, tol);
}

const pointOf = (m: Model, c: Cabinet, id: string): LegPoint | undefined =>
  isLegId(id) ? cabinetLegs(m, c)?.points[Number(id.slice(LEG_PREFIX.length)) - 1] : undefined;

/** Stojí nožka uprostřed řady (odsazení od boku nemá)? */
const isMiddle = (m: Model, c: Cabinet, q: LegPoint) => {
  const xs = (cabinetLegs(m, c)?.points ?? []).filter((o) => o.row === q.row).map((o) => o.x);
  return q.x > Math.min(...xs) + 0.1 && q.x < Math.max(...xs) - 0.1;
};

function settle(v: number, rule: readonly number[], free: boolean, tol: number, lo: number, hi: number) {
  const hit = free ? undefined : rule.find((r) => Math.abs(r - v) <= tol);
  const step = free ? 1 : STEP;
  return Math.min(Math.max(hit ?? Math.round(v / step) * step, lo), hi);
}

export interface LegDrag {
  /** Nové odsazení (vstup cabinet.setCorpus › legs). */
  readonly legs: Partial<Record<'side' | 'front' | 'rear', number>>;
  readonly label: string;
  /** Osa nožky po tahu (vlastní soustava). */
  readonly at: { readonly x: number; readonly y: number };
}

/** Tah nožky na osu `to` (chybějící souřadnice pohled nezná); prostřední nožka jde jen dopředu a dozadu. */
export function legDrag(
  m: Model,
  c: Cabinet,
  id: string,
  to: { readonly x?: number; readonly y?: number },
  free: boolean,
  tol: number,
): LegDrag | null {
  const [q, l, k] = [pointOf(m, c, id), cabinetLegs(m, c), c.corpus];
  if (!q || !l || !k) return null;
  const [r, face] = [l.diameter / 2, corpusFace(c)];
  const left = q.x <= k.width / 2;
  const legs: { side?: number; front?: number; rear?: number } = {};
  if (to.x !== undefined && !isMiddle(m, c, q)) {
    const side = left ? to.x : k.width - to.x;
    legs.side = settle(
      side,
      [LEG_DEFAULTS.side],
      free,
      tol,
      r,
      Math.min(MAX_INSET, Math.max(r, k.width / 2 - r)),
    );
  }
  const deep = Math.min(MAX_INSET, Math.max(r, (k.depth - face) / 2 - r));
  // Pravidlo bez ručního čísla (skříň bez dvířek má přední nožky dál).
  const { front: _own, ...auto } = k.legs ?? {};
  const ruleFront = legFrontOf({ ...c, corpus: { ...k, legs: auto } });
  // Vodítko dveří před korpusem: blíž k předku nožka nejde, jinak 0.
  const least = Math.ceil(legFrontOf({ ...c, corpus: { ...k, legs: { ...auto, front: 0 } } }));
  if (to.y !== undefined && q.row === 'front')
    legs.front = settle(to.y - face, [ruleFront], free, tol, Math.max(r, least), deep);
  if (to.y !== undefined && q.row === 'rear')
    legs.rear = settle(k.depth - to.y, [LEG_DEFAULTS.rear], free, tol, r, deep);
  const x = legs.side === undefined ? q.x : left ? legs.side : k.width - legs.side;
  const y =
    legs.front !== undefined ? face + legs.front : legs.rear !== undefined ? k.depth - legs.rear : q.y;
  const label = [
    legs.side !== undefined && `od boku ${legs.side}`,
    legs.front !== undefined && `od čela ${legs.front}`,
    legs.rear !== undefined && `od zad ${legs.rear}`,
  ];
  return { legs, label: label.filter(Boolean).join(', '), at: { x, y } };
}

/** Tah soklové lišty lícem na hloubku `y`: zapuštění za líc čel, přichycení k 50 a k líci korpusu. */
export function setbackDrag(c: Cabinet, y: number, free: boolean, tol: number) {
  const face = frontFace(c);
  const rule = [LEG_DEFAULTS.setback, corpusFace(c) - face];
  const setback = settle(y - face, rule, free, tol, 0, MAX_SETBACK);
  return { setback, label: `zapuštění ${setback}`, y: face + setback };
}

/** Kóta mezi dvěma body vlastní soustavy pohledu (i u natočené skříně podél své osy). */
export function dimOf(
  m: Model,
  c: Cabinet,
  view: CabinetDimView,
  pts: readonly [Vec2, Vec2],
  target: EditorDimTarget,
): EditorDim {
  const map = viewMap(m, c, view);
  const [a, b] = [map.to(pts[0]), map.to(pts[1])];
  const v = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
  const value = Math.round(Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
  return { a, b, dir: v ? 'v' : 'h', at: v ? a.x : a.y, value, target };
}

/** Dočasné kóty vybrané nožky (osa od boku a od líce korpusu / zad) nebo lišty (zapuštění od líce čel). */
export function legDims(m: Model, c: Cabinet, view: CabinetDimView, picked: string): EditorDim[] {
  const k = c.corpus;
  if (!isLegs(k)) return [];
  const up = k.plinth / 2;
  const rail = plinthRail(c);
  // Úsečka po ose x nebo y v rovině pohledu; v čele a řezu ve výšce středu soklu.
  const seg = (axis: 'x' | 'y', from: number, to: number, cross: number, key: LegDimKey) => {
    if (view === (axis === 'x' ? 'section' : 'front')) return [];
    const on = (t: number): Vec2 =>
      view !== 'plan' ? { x: t, y: up } : axis === 'x' ? { x: t, y: cross } : { x: cross, y: t };
    return [dimOf(m, c, view, [on(from), on(to)], { kind: 'legs', key })];
  };
  if (rail && picked === rail.id) return seg('y', frontFace(c), rail.y, k.width / 2, 'setback');
  const q = pointOf(m, c, picked);
  if (!q) return [];
  const across = isMiddle(m, c, q) ? [] : seg('x', q.x <= k.width / 2 ? 0 : k.width, q.x, q.y, 'side');
  const deep =
    q.row === 'front' ? seg('y', corpusFace(c), q.y, q.x, 'front') : seg('y', k.depth, q.y, q.x, 'rear');
  return [...across, ...deep];
}
