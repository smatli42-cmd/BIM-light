// Rozvržení výkresu podhledů (P6, předloha obr-vykres.png): vlevo půdorys a pod ním řez, vpravo nad razítkem detaily,
// legenda a výpis. Titulky jsou nad kresbami. Vrací místa kreseb, které na listu právě jsou, a jestli se vejdou.
import { dimensionLine } from '../dimension/align.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { frameRect, sheetFrame, type Rect } from '../sheet/formats.ts';
import { boxCenter, TITLE_GAP } from '../sheet/layout.ts';
import { sourceBox, type Box } from '../sheet/source.ts';
import { sectionOnStorey } from '../section/mark.ts';
import { sheetLook } from '../sheet/look.ts';
import { titleLayout, titleTemplate, titleText } from '../sheet/title.ts';
import { sheetBlockRect } from '../sheet/title-block.ts';
import type { Sheet, SheetDrawing } from '../sheet/types.ts';
import type { View } from '../view/types.ts';
import { DETAIL_MORE } from './detail-shape.ts';
import { sheetDims } from './follow-dims.ts';
import { sectionCrop } from './main-section.ts';
import { mainCeiling, sheetCeilings } from './plan-pairs.ts';

/** Odstup od rámečku, mezi kresbami a výška titulku (mm papíru). */
const PAD = 6;
const GAP = 5;
const TITLE = TITLE_GAP + 5.5;
/** Kolik stavby kolem podhledu půdorys ukáže (mm) a místo za poslední kótou (mm papíru). */
const WALLS = 550;
const BEYOND = 4;

export type Spot = Pick<SheetDrawing, 'anchor' | 'at' | 'crop'>;
export interface SheetLayout {
  readonly spots: ReadonlyMap<Id, Spot>;
  readonly fits: boolean;
}

/** Jak daleko od podhledů smí končit čára řezu, aby se jí výřez přizpůsobil (mm). */
const MARKS = 1500;

/** Konce čar řezů kolem podhledů: šipka s písmenem se nesmí uříznout. */
function markEnds(m: Model, view: View, rooms: readonly Vec2[]): Vec2[] {
  const [xs, ys] = [rooms.map((p) => p.x), rooms.map((p) => p.y)];
  const inside = (p: Vec2) =>
    p.x > Math.min(...xs) - MARKS &&
    p.x < Math.max(...xs) + MARKS &&
    p.y > Math.min(...ys) - MARKS &&
    p.y < Math.max(...ys) + MARKS;
  return Object.values(m.sections)
    .filter((s) => s.kind === 'section' && sectionOnStorey(m, s, view.storeyId))
    .flatMap((s) => [s.points[0], s.points.at(-1)])
    .filter((p): p is Vec2 => !!p && inside(p));
}

/** Výřez půdorysu: podhledy se stěnami a jejich kóty; místnosti bez podhledu na výkres nepatří. */
export function planCrop(m: Model, view: View): Box | null {
  const rooms = sheetCeilings(m, view.storeyId).flatMap((s) => s.plan.flatMap((p) => p.outer));
  if (!rooms.length) return null;
  const k = BEYOND * view.scale;
  const around = (p: Vec2, by: number) => [
    { x: p.x - by, y: p.y - by },
    { x: p.x + by, y: p.y + by },
  ];
  const pts = [
    ...rooms.flatMap((p) => around(p, WALLS)),
    ...markEnds(m, view, rooms).flatMap((p) => around(p, k)),
    ...sheetDims(m, view.id).flatMap((d) => {
      const l = dimensionLine(m, d);
      return l ? [l.start, l.end].flatMap((p) => around(p, k)) : [];
    }),
  ];
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return {
    min: { x: Math.min(...xs), y: Math.min(...ys) },
    max: { x: Math.max(...xs), y: Math.max(...ys) },
  };
}

/** Řez výkresu: první řez na listu, který není detail. */
export const mainSectionOf = (m: Model, sheet: Sheet): SheetDrawing | undefined =>
  sheet.drawings.find((d) => d.source.kind === 'section' && !m.sections[d.source.id]?.ceilingDetail);

interface Slot {
  readonly d: SheetDrawing;
  readonly box: Box;
  readonly scale: number;
  readonly crop: boolean;
  /** Šířka titulku (mm papíru), když se podle něj řídí rozestup kreseb. */
  readonly title?: number;
}
const sizeOf = ({ box, scale }: Slot) => ({
  w: (box.max.x - box.min.x) / scale,
  h: (box.max.y - box.min.y) / scale,
});

/** Místo, které zabere kresba i s titulkem. */
const slotWidth = (s: Slot) => Math.max(sizeOf(s).w, s.title ?? 0);

function titleWidth(m: Model, sheet: Sheet, d: SheetDrawing): number {
  const text = titleText(m, d, 0, titleTemplate(m, sheet, d));
  return titleLayout(sheetLook(m.display), { x: 0, y: 0, w: 0, h: 0 }, { x: 0, y: 0, align: 'left' }, text)
    .rect.w;
}

function slotOf(m: Model, view: View, sheet: Sheet, d: SheetDrawing): Slot | null {
  const { kind, id } = d.source;
  const s = m.sections[id];
  if (kind === 'view' && id === view.id) {
    const box = planCrop(m, view);
    return box && { d, box, scale: view.scale, crop: true };
  }
  if (kind === 'section' && s?.ceilingDetail?.viewId === view.id) {
    const w = Math.hypot(
      ...([s.points[1]?.x ?? 0, s.points[1]?.y ?? 0].map(
        (v, i) => v - ((i ? s.points[0]?.y : s.points[0]?.x) ?? 0),
      ) as [number, number]),
    );
    const r = s.range ?? { bottom: 0, top: 1 };
    const k = DETAIL_MORE;
    const box = { min: { x: k, y: r.bottom + k }, max: { x: w - k, y: r.top - k } };
    return { d, box, scale: s.scale, crop: true, title: titleWidth(m, sheet, d) };
  }
  if (kind === 'section' && s && mainSectionOf(m, sheet)?.id === d.id) {
    const c = mainCeiling(m, view.storeyId);
    return c && { d, box: sectionCrop(c, s), scale: s.scale, crop: true };
  }
  if (kind !== 'schedule' || m.schedules[id]?.filter.viewId !== view.id) return null;
  const box = sourceBox(m, d.source);
  return box && { d, box, scale: 1, crop: false };
}

/** Kresba levým horním rohem v bodě `x`, `y` papíru. */
function spotAt(s: Slot, x: number, y: number): Spot {
  const { w, h } = sizeOf(s);
  return { anchor: boxCenter(s.box), at: { x: x + w / 2, y: y - h / 2 }, ...(s.crop && { crop: s.box }) };
}

/** Řádky sloupce shora: kresby vedle sebe, dokud se vejdou do šířky. */
function rowsOf(slots: readonly Slot[], width: number): Slot[][] {
  const rows: Slot[][] = [];
  let used = 0;
  for (const s of slots) {
    const w = slotWidth(s);
    const last = rows.at(-1);
    if (last && s.d.source.kind === 'section' && used + GAP + w <= width) {
      last.push(s);
      used += GAP + w;
    } else {
      rows.push([s]);
      used = s.d.source.kind === 'section' ? w : width;
    }
  }
  return rows;
}

/** Položí sloupec shora; vrátí, jestli se vešel. */
function column(slots: readonly Slot[], area: Rect, out: Map<Id, Spot>): boolean {
  let y = area.y + area.h;
  let fits = true;
  for (const row of rowsOf(slots, area.w)) {
    let x = area.x;
    y -= TITLE;
    for (const s of row) {
      out.set(s.d.id, spotAt(s, x, y));
      x += slotWidth(s) + GAP;
    }
    fits = fits && x - GAP <= area.x + area.w + 0.01;
    y -= Math.max(...row.map((s) => sizeOf(s).h)) + GAP;
  }
  return fits && y + GAP >= area.y;
}

export function sheetLayout(m: Model, view: View, sheet: Sheet): SheetLayout {
  const f = frameRect(sheet.format, sheetFrame(sheet));
  const block = sheetBlockRect(m, sheet, f);
  const slots = sheet.drawings.flatMap((d) => slotOf(m, view, sheet, d) ?? []);
  const isDetail = (s: Slot) => !!m.sections[s.d.source.id]?.ceilingDetail;
  const isTable = (s: Slot) => s.d.source.kind === 'schedule';
  const left = slots.filter((s) => !isDetail(s) && !isTable(s));
  const right = [...slots.filter(isDetail), ...slots.filter(isTable)];
  const spots = new Map<Id, Spot>();
  const top = f.y + f.h - PAD / 2;
  const a = column(
    left,
    { x: f.x + PAD, y: f.y + PAD, w: block.x - f.x - 2 * PAD, h: top - f.y - PAD },
    spots,
  );
  const from = block.y + block.h + GAP;
  const b = column(right, { x: block.x, y: from, w: block.w - PAD / 2, h: top - from }, spots);
  return { spots, fits: a && b };
}
