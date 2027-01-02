// Nejkratší posun kresby, která přesahuje rámeček listu nebo leží pod razítkem (zkouška novinek 2027-01-02). Zda
// přesahuje, rozhoduje tentýž výpočet jako upozornění (overflow.ts); tady se jen hledá, kam s ní.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { composeSheet, type PlacedDrawing } from './compose.ts';
import type { Rect } from './formats.ts';
import { overlaps } from './layout.ts';
import { sheetLook } from './look.ts';
import { inkIn, overRoom, sheetRoom, watched, type SheetRoom } from './overflow.ts';
import { PERSPECTIVE_LABEL } from '../view-3d-drawing/paper.ts';
import { sourceInfo } from './source.ts';
import { drawingTitlePos, titleLayout, titleLookOf, titleRoom } from './title.ts';
import type { Sheet } from './types.ts';

/** Nová poloha kresby a názvy kreseb, které tam zakryje; nebo důvod, proč se dovnitř nevejde. */
export type IntoFrame = { readonly at: Vec2; readonly covers: readonly string[] } | { readonly why: string };

interface Other {
  readonly name: string;
  readonly rects: readonly Rect[];
}

interface Task {
  readonly d: PlacedDrawing;
  readonly room: SheetRoom;
  readonly others: readonly Other[];
  /** Titulek kresby posunuté o `v` (u kraje papíru se zmenšuje, proto se skládá znovu). */
  readonly titleAt: (v: Vec2) => Rect | undefined;
}

/** Dotyk hran ještě není překrytí (zaokrouhlení). */
const TOUCH = -0.01;
/** Kolik poloh na osu se zkusí, když kresba musí prázdným rohem pod razítko. */
const GRID = 15;

const shifted = (r: Rect, v: Vec2): Rect => ({ ...r, x: r.x + v.x, y: r.y + v.y });
const length = (v: Vec2) => Math.hypot(v.x, v.y);

function task(m: Model, sheet: Sheet, d: PlacedDrawing, all: readonly PlacedDrawing[], frame: Rect): Task {
  const look = titleLookOf(m, sheetLook(m.display), d.drawing);
  const pos = drawingTitlePos(look, d.drawing, d.rect);
  const text = d.title?.text;
  return {
    d,
    room: sheetRoom(m, sheet, frame),
    // Přes situaci na celém listu se ostatní kresby kladou záměrně.
    others: all
      .filter((o) => o !== d && !(sourceInfo(m, o.drawing.source) && !watched(m, o.drawing)))
      .map((o) => ({
        name: sourceInfo(m, o.drawing.source)?.name ?? 'chybějící pohled',
        rects: o.title ? [o.rect, o.title.rect] : [o.rect],
      })),
    titleAt: (v) =>
      text === undefined
        ? undefined
        : titleLayout(look, shifted(d.rect, v), pos, text, titleRoom(sheet)).rect,
  };
}

/** Posuny po jedné ose, při kterých se hrana kresby nebo titulku dotkne rámečku, razítka nebo jiné kresby. */
function shifts(t: Task, axis: 'x' | 'y'): number[] {
  const size = axis === 'x' ? 'w' : 'h';
  const { frame: f, stamp } = t.room;
  const title = t.titleAt({ x: 0, y: 0 });
  // Druhý rozměr titulku platí u levého kraje rámečku: tam má nejvíc místa.
  const free = t.titleAt({ x: f.x - t.d.rect.x, y: 0 });
  const parts = [t.d.rect, title, title && free && { ...title, w: free.w }].filter((r) => !!r);
  const walls = [stamp, ...t.others.flatMap((o) => o.rects)];
  const to = parts.flatMap((p) => [
    f[axis] - p[axis],
    f[axis] + f[size] - p[axis] - p[size],
    ...walls.flatMap((w) => [w[axis] - p[axis] - p[size], w[axis] + w[size] - p[axis]]),
  ]);
  const r = t.d.rect;
  const fits = (v: number) => r[axis] + v >= f[axis] - 1 && r[axis] + v + r[size] <= f[axis] + f[size] + 1;
  return [...new Set([0, ...to])].filter(fits);
}

/** Rovnoměrná síť poloh v rámečku. */
function grid(t: Task, axis: 'x' | 'y'): number[] {
  const size = axis === 'x' ? 'w' : 'h';
  const room = t.room.frame[size] - t.d.rect[size];
  if (room < 0) return [];
  const from = t.room.frame[axis] - t.d.rect[axis];
  return Array.from({ length: GRID + 1 }, (_, i) => from + (room * i) / GRID);
}

interface Spot {
  readonly v: Vec2;
  readonly covers: readonly string[];
}

/** Nejbližší poloha v rámečku a mimo razítko; přednost má ta, která zakryje nejmíň jiných kreseb. */
function nearest(t: Task, xs: readonly number[], ys: readonly number[]): Spot | undefined {
  const spots = xs.flatMap((x) =>
    ys.flatMap((y): Spot[] => {
      const v = { x, y };
      const title = t.titleAt(v);
      // Obsah pod razítkem se zkoumá až u vybrané polohy (je to nejdražší část).
      if (overRoom(t.room, shifted(t.d.rect, v), title, () => false)) return [];
      const own = title ? [shifted(t.d.rect, v), title] : [shifted(t.d.rect, v)];
      const hit = (o: Other) => o.rects.some((r) => own.some((q) => overlaps(q, r, TOUCH)));
      return [{ v, covers: t.others.filter(hit).map((o) => o.name) }];
    }),
  );
  spots.sort((a, b) => a.covers.length - b.covers.length || length(a.v) - length(b.v));
  const { block } = t.room;
  return spots.find(({ v }) => {
    const under = overlaps(shifted(t.d.rect, v), block, 0);
    return !under || !inkIn(t.d, shifted(block, { x: -v.x, y: -v.y }));
  });
}

const mm = (w: number, h: number) => `${Math.ceil(w)} × ${Math.ceil(h)} mm`;

/** Vejde se obdélník do rámečku vlevo od razítka (v pravém dolním rohu), nebo nad něj? */
const fitsBeside = ({ frame: f, stamp }: SheetRoom, w: number, h: number) =>
  w <= f.w && h <= f.h && (w <= stamp.x - f.x || h <= f.y + f.h - stamp.y - stamp.h);

/** Proč se kresba do rámečku nevejde a co s tím. */
function whyNot(m: Model, t: Task): string {
  const { rect, drawing } = t.d;
  const { frame } = t.room;
  const info = sourceInfo(m, drawing.source);
  const v = { x: frame.x - rect.x, y: 0 };
  const title = t.titleAt(v);
  const left = Math.min(frame.x, title?.x ?? frame.x);
  const w = Math.max(frame.x + rect.w, title ? title.x + title.w : 0) - left;
  const bottom = Math.min(rect.y, title?.y ?? rect.y);
  const h = Math.max(rect.y + rect.h, title ? title.y + title.h : rect.y) - bottom;
  const table = drawing.source.kind === 'schedule';
  const turned = !table && fitsBeside(t.room, rect.h, rect.w + h - rect.h);
  const smaller = info?.scaleText === PERSPECTIVE_LABEL ? 'zmenši šířku pohledu' : 'zmenši měřítko';
  const advice = [
    table ? 'rozděl výkaz na víc listů' : smaller,
    ...(turned ? ['otoč ji'] : []),
    'zvol větší papír',
  ];
  const what = `„${info?.name ?? ''}“${title ? ' i s titulkem' : ''}`;
  const big = w > frame.w + 1 || h > frame.h + 1;
  const reason = big
    ? `Kresba ${what} (${mm(w, h)}) je větší než rámeček výkresu (${Math.floor(frame.w)} × ${Math.floor(frame.h)} mm)`
    : `Kresba ${what} (${mm(w, h)}) se do rámečku vedle razítka nevejde`;
  return `${reason}: ${advice.slice(0, -1).join(', ')} nebo ${advice.at(-1)}.`;
}

function search(m: Model, t: Task): IntoFrame {
  const spot = nearest(t, shifts(t, 'x'), shifts(t, 'y')) ?? nearest(t, grid(t, 'x'), grid(t, 'y'));
  if (!spot) return { why: whyNot(m, t) };
  const { at } = t.d.drawing;
  return { at: { x: at.x + spot.v.x, y: at.y + spot.v.y }, covers: spot.covers };
}

interface Known {
  readonly content: PlacedDrawing['content'];
  readonly to: IntoFrame;
}
/** Okno výkresu se ptá při každém překreslení; model je neměnný, dopočítaný 3D pohled má nový obsah. */
const known = new WeakMap<Model, Map<Id, Known>>();

/** Kam posunout kresbu, aby nepřesahovala; kresba, která nepřesahuje (nebo neexistuje) = null. */
export function intoFrame(m: Model, sheetId: Id, drawingId: Id): IntoFrame | null {
  const sheet = m.sheets[sheetId];
  const c = composeSheet(m, sheetId);
  const d = c?.drawings.find((x) => x.drawing.id === drawingId);
  if (!sheet || !c || !d || !watched(m, d.drawing)) return null;
  const was = known.get(m)?.get(drawingId);
  if (was && was.content === d.content) return was.to;
  const t = task(m, sheet, d, c.drawings, c.frame);
  if (!overRoom(t.room, d.rect, d.title?.rect, () => inkIn(d, t.room.block))) return null;
  const to = search(m, t);
  known.set(m, (known.get(m) ?? new Map<Id, Known>()).set(drawingId, { content: d.content, to }));
  return to;
}
