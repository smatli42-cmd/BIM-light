// Kóty a nadpis panelu výkresu obkladu (generované, neukládají se – základ 4): vlevo svislý řetězec
// výšek zón (podlaha, sokl, obklad, strop), vpravo výšky otvorů (parapet, nadpraží), dole řetězec otvorů
// a celková délka líce, pod nimi nadpis „Pohled A“. Podlaha a strop: celkové rozměry. Kresba kóty je
// stejná jako délková kóta v řezu (section-dim/draw.ts), nastavení kót ze stylu pohledu.
import type { Primitive } from '../drawing/primitives.ts';
import { zoneBands, zonesFor } from '../covering/zones.ts';
import { panelBoundaries } from './panel-parts.ts';
import { drawSectionDim } from '../section-dim/draw.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import type { PanelCtx } from './draw-panel.ts';
import { toDrawing, type RoomElevationPanel } from './panels.ts';
import { movePrimitives, panelLabel } from './viewports.ts';

/** Odstup řetězců kót od panelu (mm na papíře). */
const ROW_MM = 9;

/** Seřazené různé hodnoty v mezích (krajní vždy). */
function stops(a: number, b: number, inner: readonly number[]): number[] {
  const all = [a, ...inner.filter((x) => x > a + 1 && x < b - 1), b].sort((x, y) => x - y);
  return all.filter((x, i) => i === 0 || x - (all[i - 1] as number) > 1);
}

/** Řetězec kót: po sobě jdoucí úseky mezi hodnotami (svisle v ose x = at, vodorovně v y = at). */
function chain(
  c: PanelCtx,
  set: DimensionSettings,
  id: string,
  vertical: boolean,
  at: number,
  values: number[],
): Primitive[] {
  return values.slice(1).flatMap((b, i) => {
    const a = values[i] as number;
    const pts: [{ x: number; y: number }, { x: number; y: number }] = vertical
      ? [
          { x: at, y: a },
          { x: at, y: b },
        ]
      : [
          { x: a, y: at },
          { x: b, y: at },
        ];
    const d = { id: `${id}/${i}`, orientation: vertical ? ('vertical' as const) : ('horizontal' as const) };
    return drawSectionDim(d, pts, set, c.scale, c.look.annotation);
  });
}

function title(c: PanelCtx, p: RoomElevationPanel, y: number): Primitive {
  const x0 = toDrawing(p, { x: p.box.u0, y: p.box.v0 }).x;
  const text =
    p.place === 'wall'
      ? `Pohled ${p.mark}`
      : p.place === 'floor'
        ? 'Podlaha'
        : p.slope
          ? panelLabel(p)
          : 'Strop – pohled nahoru (zrcadlově)';
  return {
    kind: 'text',
    at: { x: x0 + (p.box.u1 - p.box.u0) / 2, y },
    text,
    heightMm: c.paper.roomNumberText,
    angle: 0,
    bold: true,
    color: c.look.annotation.lineColor,
    source: { elementId: c.view.id, role: 'nadpis pohledu' },
  };
}

/** Kóty a nadpis panelu stěny. */
function wallDims(c: PanelCtx, p: RoomElevationPanel, set: DimensionSettings): Primitive[] {
  const k = c.scale;
  const { u0, v0, u1, v1 } = p.box;
  const x0 = toDrawing(p, { x: u0, y: 0 }).x;
  const x1 = toDrawing(p, { x: u1, y: 0 }).x;
  const tops = p.wallId && p.side ? zoneBands(zonesFor(c.room, p.wallId, p.side), v1).map((b) => b.v1) : [];
  const id = `${c.view.id}/${p.key}`;
  const out = chain(c, set, `${id}/zóny`, true, x0 - ROW_MM * k, stops(v0, v1, tops));
  // Hrany otvorů a dílů dělení (kout sprchy, čtverec na stěně) v řadě pod a vpravo od panelu: svislé
  // hranice dílů dole, vodorovné vpravo (i s konci hranic).
  const bs = panelBoundaries(c.room, p);
  const has = p.openings.length > 0 || bs.length > 0;
  if (has) {
    const vs = [
      ...p.openings.flatMap((o) => [o.v0, o.v1]),
      ...bs.flatMap((b) => (b.dir === 'h' ? [b.pos] : [b.p.y, b.q.y])),
    ];
    const us = [
      ...p.openings.flatMap((o) => [o.u0, o.u1]),
      ...bs.flatMap((b) => (b.dir === 'v' ? [b.pos] : [b.p.x, b.q.x])),
    ].map((u) => u + p.dx);
    out.push(...chain(c, set, `${id}/výšky otvorů`, true, x1 + ROW_MM * k, stops(v0, v1, vs)));
    out.push(...chain(c, set, `${id}/otvory`, false, v0 - ROW_MM * k, stops(x0, x1, us)));
  }
  const rows = has ? 2 : 1;
  out.push(...chain(c, set, `${id}/délka`, false, v0 - rows * ROW_MM * k, [x0, x1]));
  out.push(title(c, p, v0 - (rows * ROW_MM + 9) * k));
  return out;
}

/** Celkové rozměry a nadpis podlahy / stropu. */
function flatDims(c: PanelCtx, p: RoomElevationPanel, set: DimensionSettings): Primitive[] {
  const k = c.scale;
  const a = toDrawing(p, { x: p.box.u0, y: p.box.v0 });
  const b = toDrawing(p, { x: p.box.u1, y: p.box.v1 });
  const [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  const id = `${c.view.id}/${p.key}`;
  return [
    ...chain(c, set, `${id}/šířka`, false, y0 - ROW_MM * k, [a.x, b.x]),
    ...chain(c, set, `${id}/hloubka`, true, a.x - ROW_MM * k, [y0, y1]),
    title(c, p, y0 - (ROW_MM + 9) * k),
  ];
}

export function drawPanelDims(c: PanelCtx, p: RoomElevationPanel, set: DimensionSettings): Primitive[] {
  if (p.place !== 'wall') return flatDims(c, p, set);
  // Kóty stěny počítají výšky v rovině líce; svislý posun výřezu (PR1210-2) se přičte celé kresbě kót.
  return p.dy ? movePrimitives(wallDims(c, { ...p, dy: 0 }, set), { x: 0, y: p.dy }) : wallDims(c, p, set);
}

/** Spodní okraj panelu i s kótami a nadpisem (výkres; legenda se kreslí pod nejnižší). */
export function panelBottom(c: PanelCtx, p: RoomElevationPanel): number {
  const a = toDrawing(p, { x: p.box.u0, y: p.box.v0 }).y;
  const b = toDrawing(p, { x: p.box.u1, y: p.box.v1 }).y;
  const rows = p.place === 'wall' && (p.openings.length || panelBoundaries(c.room, p).length) ? 2 : 1;
  return Math.min(a, b) - (rows * ROW_MM + 9 + 4) * c.scale;
}
