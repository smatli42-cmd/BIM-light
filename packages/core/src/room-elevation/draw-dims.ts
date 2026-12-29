// Kóty a nadpis panelu výkresu obkladu (generované, neukládají se – základ 4): vlevo svislý řetězec
// výšek zón (podlaha, sokl, obklad, strop), vpravo výšky otvorů (parapet, nadpraží), dole řetězec otvorů
// a celková délka líce, pod nimi nadpis „Pohled A“ (u sprchy „Pohled B – sprcha“). Podlaha a strop: celkové rozměry. Kresba kóty je
// stejná jako délková kóta v řezu (section-dim/draw.ts), vzhled z položek kresby kót.
import type { Primitive } from '../drawing/primitives.ts';
import { zoneBands, zonesFor } from '../covering/zones.ts';
import { panelBoundaries } from './panel-parts.ts';
import { drawSectionDim, type DimReach } from '../section-dim/draw.ts';
import { spreadNumbers } from '../section-dim/spread.ts';
import type { DimensionLook } from '../dimension/look.ts';
import type { PanelCtx } from './draw-panel.ts';
import { HEIGHT_ROW_MM, type PanelFixtures } from './fixtures.ts';
import { toDrawing, type RoomElevationPanel } from './panels.ts';
import { movePrimitives, panelLabel } from './viewports.ts';

/** Odstup řetězců kót od panelu (mm na papíře). */
const ROW_MM = 9;

/** Seřazené různé hodnoty v mezích (krajní vždy). */
function stops(a: number, b: number, inner: readonly number[]): number[] {
  const all = [a, ...inner.filter((x) => x > a + 1 && x < b - 1), b].sort((x, y) => x - y);
  return all.filter((x, i) => i === 0 || x - (all[i - 1] as number) > 1);
}

/**
 * Řetězec kót: po sobě jdoucí úseky mezi hodnotami (svisle v ose x = at, vodorovně v y = at). `spread` = čísla krátkých
 * úseků ustoupí ze značek (řady předmětů; ostatní řady výkresu obkladu se kreslí jako dosud).
 * `from` = odkud vede ke každé hodnotě odkazová čára; chybí = jen krátká čárka na konci kóty.
 */
function chain(
  c: PanelCtx,
  look: DimensionLook,
  id: string,
  vertical: boolean,
  at: number,
  values: number[],
  spread = false,
  from?: readonly number[],
): Primitive[] {
  const lines = values.slice(1).map((b, i) => {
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
    const reach = [i, i + 1].map((k): [number, number] | null =>
      from ? [from[k] ?? at, from[k] ?? at] : null,
    );
    return { d, pts, reach: reach as unknown as DimReach };
  });
  const placed = spread ? spreadNumbers(lines, look.set, c.scale, true) : null;
  return lines.flatMap(({ d, pts, reach }) =>
    drawSectionDim(placed?.get(d.id) ?? d, pts, look, c.scale, reach),
  );
}

/** „Pohled B – sprcha“: stěna s baterií sprchy; písmeno drží orientační půdorys. */
const wallTitle = (p: RoomElevationPanel, fs: PanelFixtures | null) =>
  `${panelLabel(p)}${fs?.chains.some((h) => h.label === 'sprcha') ? ' – sprcha' : ''}`;

function title(c: PanelCtx, p: RoomElevationPanel, y: number, fs: PanelFixtures | null = null): Primitive {
  const x0 = toDrawing(p, { x: p.box.u0, y: p.box.v0 }).x;
  const text =
    p.place === 'wall'
      ? wallTitle(p, fs)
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

/** Hrany otvorů a dílů dělení mají vlastní řadu pod a vpravo od panelu. */
const hasEdges = (c: PanelCtx, p: RoomElevationPanel): boolean =>
  p.openings.length > 0 || panelBoundaries(c.room, p).length > 0;

/** Řad kót pod panelem: předměty, otvory s díly a celková délka. */
const rowsBelow = (c: PanelCtx, p: RoomElevationPanel, fs: PanelFixtures | null): number =>
  p.place !== 'wall' ? 1 : (fs?.marks.length ? 1 : 0) + (hasEdges(c, p) ? 1 : 0) + 1;

/** Výšky předmětů vpravo od panelu: řetěz na druh, pod ním jeho název. */
function heightDims(c: PanelCtx, p: RoomElevationPanel, look: DimensionLook, fs: PanelFixtures): Primitive[] {
  const k = c.scale;
  const start = p.dx + p.box.u1 + (hasEdges(c, p) ? 2 : 1) * ROW_MM * k;
  return fs.chains.flatMap((h, i) => {
    const x = start + i * HEIGHT_ROW_MM * k;
    const id = `${c.view.id}/${p.key}/výšky předmětů ${i}`;
    const from = [null, ...h.starts].map((u) => p.dx + (u ?? p.box.u1));
    return [
      ...chain(c, look, id, true, x, [p.box.v0, ...h.heights], true, from),
      {
        ...{ kind: 'text' as const, at: { x, y: p.box.v0 - 4 * k }, text: h.label, angle: 0 },
        ...{ heightMm: c.paper.labelText * 0.8, color: c.look.annotation.lineColor },
        source: { elementId: c.view.id, role: 'druh předmětu' },
      },
    ];
  });
}

/** Kóty a nadpis panelu stěny. */
function wallDims(
  c: PanelCtx,
  p: RoomElevationPanel,
  look: DimensionLook,
  fs: PanelFixtures | null,
): Primitive[] {
  const k = c.scale;
  const { u0, v0, u1, v1 } = p.box;
  const x0 = toDrawing(p, { x: u0, y: 0 }).x;
  const x1 = toDrawing(p, { x: u1, y: 0 }).x;
  const tops = p.wallId && p.side ? zoneBands(zonesFor(c.room, p.wallId, p.side), v1).map((b) => b.v1) : [];
  const id = `${c.view.id}/${p.key}`;
  const out = chain(c, look, `${id}/zóny`, true, x0 - ROW_MM * k, stops(v0, v1, tops));
  // Hrany otvorů a dílů dělení (kout sprchy, čtverec na stěně) v řadě pod a vpravo od panelu: svislé
  // hranice dílů dole, vodorovné vpravo (i s konci hranic).
  const bs = panelBoundaries(c.room, p);
  let row = 0;
  if (fs?.marks.length) {
    row++;
    const us = fs.marks.map((u) => u + p.dx);
    const at = stops(x0, x1, us);
    const from = at.map(() => v0);
    out.push(...chain(c, look, `${id}/předměty`, false, v0 - ROW_MM * k, at, true, from));
  }
  if (fs) out.push(...heightDims(c, p, look, fs));
  if (hasEdges(c, p)) {
    row++;
    const vs = [
      ...p.openings.flatMap((o) => [o.v0, o.v1]),
      ...bs.flatMap((b) => (b.dir === 'h' ? [b.pos] : [b.p.y, b.q.y])),
    ];
    const us = [
      ...p.openings.flatMap((o) => [o.u0, o.u1]),
      ...bs.flatMap((b) => (b.dir === 'v' ? [b.pos] : [b.p.x, b.q.x])),
    ].map((u) => u + p.dx);
    out.push(...chain(c, look, `${id}/výšky otvorů`, true, x1 + ROW_MM * k, stops(v0, v1, vs)));
    out.push(...chain(c, look, `${id}/otvory`, false, v0 - row * ROW_MM * k, stops(x0, x1, us)));
  }
  const rows = row + 1;
  out.push(...chain(c, look, `${id}/délka`, false, v0 - rows * ROW_MM * k, [x0, x1]));
  out.push(title(c, p, v0 - (rows * ROW_MM + 9) * k, fs));
  return out;
}

/** Celkové rozměry a nadpis podlahy / stropu. */
function flatDims(c: PanelCtx, p: RoomElevationPanel, look: DimensionLook): Primitive[] {
  const k = c.scale;
  const a = toDrawing(p, { x: p.box.u0, y: p.box.v0 });
  const b = toDrawing(p, { x: p.box.u1, y: p.box.v1 });
  const [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  const id = `${c.view.id}/${p.key}`;
  return [
    ...chain(c, look, `${id}/šířka`, false, y0 - ROW_MM * k, [a.x, b.x]),
    ...chain(c, look, `${id}/hloubka`, true, a.x - ROW_MM * k, [y0, y1]),
    title(c, p, y0 - (ROW_MM + 9) * k),
  ];
}

export function drawPanelDims(
  c: PanelCtx,
  p: RoomElevationPanel,
  look: DimensionLook,
  fs: PanelFixtures | null = null,
): Primitive[] {
  if (p.place !== 'wall') return flatDims(c, p, look);
  // Kóty stěny počítají výšky v rovině líce; svislý posun výřezu (PR1210-2) se přičte celé kresbě kót.
  return p.dy
    ? movePrimitives(wallDims(c, { ...p, dy: 0 }, look, fs), { x: 0, y: p.dy })
    : wallDims(c, p, look, fs);
}

/** Spodní okraj panelu i s kótami a nadpisem (výkres; legenda se kreslí pod nejnižší). */
export function panelBottom(c: PanelCtx, p: RoomElevationPanel, fs: PanelFixtures | null = null): number {
  const a = toDrawing(p, { x: p.box.u0, y: p.box.v0 }).y;
  const b = toDrawing(p, { x: p.box.u1, y: p.box.v1 }).y;
  return Math.min(a, b) - (rowsBelow(c, p, fs) * ROW_MM + 9 + 4) * c.scale;
}
