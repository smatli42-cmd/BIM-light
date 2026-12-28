// Rozpiska úprav pod výkresem obkladu (prvky stavby 9, krok A připomínek 2026-12-07): nadpis, záhlaví
// sloupců s čarou a řádek za každý typ – značka (číslo + čtvereček vzorku jako na stěně), úprava, formát,
// spára, plocha, celé / řezané kusy a úzké řezy; pod tabulkou vysvětlivky značek. Řádek je vysoký jako
// vzorek + mezera (`paperSizes.legendSwatch`, `legendRowGap`), text svisle na střed vzorku. Šířky sloupců
// podle nejdelšího textu (odhad, písmo zná jen vykreslení). Čísla zarovnaná vpravo.
import type { Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { areaM2 } from '../room/queries.ts';
import { LEGEND_PAPER } from '../style/presets/defaults.ts';
import type { PanelCtx } from './draw-panel.ts';
import { strokeOf } from './look.ts';
import type { LegendRow } from './legend-rows.ts';
import { legendSwatch } from './legend-swatch.ts';

const m2 = (mm2: number) => `${areaM2(mm2).toFixed(2).replace('.', ',')} m²`;
const num = (n: number | null) => (n === null ? '–' : String(n));

interface Column {
  readonly head: string;
  readonly right?: boolean;
  readonly value: (r: LegendRow) => string;
}

export const LEGEND_COLUMNS: readonly Column[] = [
  { head: 'Úprava', value: (r) => r.type.name },
  { head: 'Formát', value: (r) => (r.format ? `${r.format} mm` : '–') },
  { head: 'Spára', value: (r) => (r.joint === null ? '–' : `${r.joint} mm`), right: true },
  { head: 'Plocha', value: (r) => m2(r.area), right: true },
  { head: 'Celé', value: (r) => num(r.whole), right: true },
  { head: 'Řezané', value: (r) => num(r.cut), right: true },
  { head: 'Úzké řezy', value: (r) => num(r.narrow), right: true },
];

/** Vysvětlivky pod tabulkou (jen se spárořezem); výplň úzkých řezů jen se zapnutým zvýrazněním. */
export const legendNotes = (joints: boolean, narrowCuts: boolean): string[] => {
  if (!joints) return [];
  const origin = 'Křížek s kroužkem = počátek spárořezu';
  return [narrowCuts ? `${origin}, výplň = úzký řez (pod třetinu dlaždice).` : `${origin}.`];
};

/** Barvy vývodů (makety Výkres koupelny). */
export const OUTLET_NOTE = 'Zelená odpad, červená teplá, modrá studená voda. Výšky od čisté podlahy.';

interface Ctx {
  readonly c: PanelCtx;
  /** Levý horní roh rozpisky ve výkrese a měřítko (mm na papíře → výkres). */
  readonly x: number;
  readonly y: number;
  readonly s: number;
  readonly h: number;
}

/** Text v poloze (dx, dy) mm na papíře od levého horního rohu (dy dolů = účaří). */
function text(
  k: Ctx,
  dx: number,
  dy: number,
  s: string,
  opts: { h?: number; bold?: boolean; right?: boolean } = {},
) {
  return {
    kind: 'text',
    at: { x: k.x + dx * k.s, y: k.y - dy * k.s },
    text: s,
    heightMm: opts.h ?? k.h,
    angle: 0,
    align: opts.right ? 'right' : 'left',
    ...(opts.bold ? { bold: true } : {}),
    color: k.c.look.annotation.lineColor,
    source: { elementId: k.c.view.id, role: 'legenda' },
  } satisfies Primitive;
}

const colWidth = (col: Column, rows: readonly LegendRow[], h: number) =>
  Math.max(textWidth(col.head, h), ...rows.map((r) => textWidth(col.value(r), h)));

/** Kotvy sloupců (levý, u čísel pravý okraj; mm na papíře od začátku tabulky) a celková šířka. */
function columnAnchors(rows: readonly LegendRow[], h: number, first: number) {
  const gap = 2 * h;
  let x = first + gap;
  const anchors = LEGEND_COLUMNS.map((col) => {
    const w = colWidth(col, rows, h);
    const a = col.right ? x + w : x;
    x += w + gap;
    return a;
  });
  return { anchors, width: x - gap };
}

/** Záhlaví, čára pod ním a řádky; vrací svislou polohu pod tabulkou (mm na papíře). */
function table(k: Ctx, rows: readonly LegendRow[], top: number, out: Primitive[]): number {
  const { c, h } = k;
  const sw = c.paper.legendSwatch ?? LEGEND_PAPER.legendSwatch;
  const gap = c.paper.legendRowGap ?? LEGEND_PAPER.legendRowGap;
  const markW = textWidth('99', h);
  const { anchors, width } = columnAnchors(rows, h, markW + h + sw);
  out.push(text(k, 0, top, 'Značka', { bold: true }));
  LEGEND_COLUMNS.forEach((col, i) =>
    out.push(text(k, anchors[i] ?? 0, top, col.head, { bold: true, right: col.right ?? false })),
  );
  let at = top + 0.6 * h;
  const y = k.y - at * k.s;
  out.push({
    kind: 'line',
    points: [
      { x: k.x, y },
      { x: k.x + width * k.s, y },
    ],
    closed: false,
    stroke: strokeOf(c.look.annotation, c.look.annotation.projectionPen),
    source: { elementId: c.view.id, role: 'legenda' },
  });
  for (const r of rows) {
    const base = at + gap + sw / 2 + 0.35 * h;
    out.push(text(k, 0, base, r.mark));
    out.push(...legendSwatch(c, r.type, k.x + (markW + h) * k.s, k.y - (at + gap + sw) * k.s, sw * k.s));
    LEGEND_COLUMNS.forEach((col, i) =>
      out.push(text(k, anchors[i] ?? 0, base, col.value(r), { right: col.right ?? false })),
    );
    at += sw + gap;
  }
  return at + gap;
}

/** Rozpiska s levým horním rohem (x, y) ve výkrese; bez řádků jen poznámky (např. hláška bez stěn). */
export function drawLegend(
  c: PanelCtx,
  rows: readonly LegendRow[],
  notes: readonly string[],
  x: number,
  y: number,
): Primitive[] {
  const k: Ctx = { c, x, y, s: c.scale, h: c.paper.roomText };
  const out: Primitive[] = [];
  let at = 0;
  if (rows.length) {
    const title = c.paper.roomNumberText;
    out.push(text(k, 0, title, 'Legenda úprav povrchů', { h: title, bold: true }));
    at = table(k, rows, title + (c.paper.legendRowGap ?? LEGEND_PAPER.legendRowGap) + k.h, out);
  }
  const line = k.h * c.paper.roomLineSpacing;
  notes.forEach((n, i) => out.push(text(k, 0, at + k.h + i * line, n)));
  return out;
}
