// Dočasné kóty ve výkresu obkladu (standard ručního kreslení 2.6, etapa RK4; jen obrazovka): u vybrané dělicí
// čáry vzdálenosti ke krajům plochy, u jednoho vybraného dílu jeho šířka a výška a odstupy od krajů plochy.
// Klik na číslo otevře přepis a posune čáru, která díl na té straně ohraničuje (covering.moveDivider).
import {
  elevationDividerById,
  elevationParts,
  formatLength,
  moveDividerParams,
  panelBoundaries,
  parseNumber,
  toDrawing,
  type ElevationDividerHit,
  type Model,
  type RoomElevationPanel,
  type Vec2,
} from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import { changedOnly } from '../../interaction/value-edit.ts';
import { SELECT } from '../../render/overlay.ts';
import { activeTool } from '../../session/elevation-tools.ts';
import type { Session } from '../../session/session.ts';
import { selectedDivider, selectedParts, surfaceOf } from './part-actions.ts';

export interface ElevationDim {
  /** Krajní body ve výkresu (mm) a míra. */
  readonly a: Vec2;
  readonly b: Vec2;
  readonly mm: number;
  /** Čára, kterou přepis čísla posune, a její nová poloha pro míru `v`; chybí = jen údaj. */
  readonly line?: ElevationDividerHit;
  readonly pos?: (v: number) => number;
}

type Axis = 'v' | 'h';
const pt = (axis: Axis, along: number, across: number): Vec2 =>
  axis === 'v' ? { x: along, y: across } : { x: across, y: along };

/** Kóty podél osy přes meze `marks`; `edges` = čáry na mezích (null = kraj plochy). */
function chain(
  p: RoomElevationPanel,
  axis: Axis,
  across: number,
  marks: readonly number[],
  edges: readonly (ElevationDividerHit | null)[],
): ElevationDim[] {
  return marks.slice(1).flatMap((hi, i) => {
    const lo = marks[i] as number;
    if (hi - lo < 1) return [];
    const ends = {
      a: toDrawing(p, pt(axis, lo, across)),
      b: toDrawing(p, pt(axis, hi, across)),
      mm: hi - lo,
    };
    const [first, last] = [edges[i], edges[i + 1]];
    if (last) return [{ ...ends, line: last, pos: (v: number) => lo + v }];
    if (first) return [{ ...ends, line: first, pos: (v: number) => hi - v }];
    return [ends];
  });
}

function dividerDims(hit: ElevationDividerHit): ElevationDim[] {
  const { panel: p, boundary: l } = hit;
  if (l.dir === 'free') return [];
  const [lo, hi] = l.dir === 'v' ? [p.box.u0, p.box.u1] : [p.box.v0, p.box.v1];
  return chain(p, l.dir, (l.a + l.b) / 2, [lo, l.pos, hi], [null, hit, null]);
}

/** Díl ohraničený rovnými čarami: šířka, výška a odstupy od krajů plochy. */
function partDims(model: Model, id: string, surface: string, partId: string): ElevationDim[] {
  const x = elevationParts(model, id, true).find((q) => q.surface === surface && q.part.id === partId);
  const room = x && model.rooms[x.roomId];
  if (!x || !room || x.rings.some((r) => r.length !== 4)) return [];
  const p = x.panel;
  const xs = x.rects.flatMap((r) => [r.x0 - p.dx, r.x1 - p.dx]);
  const ys = x.rects.flatMap((r) => [r.y0, r.y1].map((y) => (p.flipV ? p.dy - y : y - p.dy)));
  const box = { u0: Math.min(...xs), u1: Math.max(...xs), v0: Math.min(...ys), v1: Math.max(...ys) };
  const bounds = panelBoundaries(room, p).filter((b) => b.id.startsWith('d'));
  const edge = (dir: Axis, pos: number, a: number, b: number): ElevationDividerHit | null => {
    const l = bounds.find((q) => q.dir === dir && Math.abs(q.pos - pos) < 0.5 && q.a < b - 1 && q.b > a + 1);
    return l ? { roomId: x.roomId, panel: p, surface, boundary: l } : null;
  };
  const u = [box.u0, box.u1].map((q) => edge('v', q, box.v0, box.v1));
  const v = [box.v0, box.v1].map((q) => edge('h', q, box.u0, box.u1));
  // Kóty leží ve třetině dílu, aby se vodorovná a svislá řada nekřížily v číslech.
  const [mu, mv] = [box.u0 + (box.u1 - box.u0) / 3, box.v0 + (box.v1 - box.v0) / 3];
  return [
    ...chain(p, 'v', mv, [p.box.u0, box.u0, box.u1, p.box.u1], [null, ...u, null]),
    ...chain(p, 'h', mu, [p.box.v0, box.v0, box.v1, p.box.v1], [null, ...v, null]),
  ];
}

let memo: { model: Model; key: string; dims: ElevationDim[] } | null = null;

/** Dočasné kóty výběru ve výkresu `id` (přepočet jen po změně modelu nebo výběru, ne při pohybu myši). */
export function elevationDims(s: Session, model: Model, id: string): ElevationDim[] {
  const line = selectedDivider(s);
  const part = selectedParts(s);
  const face = line?.face ?? part?.face;
  if (!face || (!line && part?.ids.length !== 1)) return [];
  const surface = surfaceOf(face);
  const what = line?.divider ?? part?.main ?? '';
  const key = `${id}|${face.roomId}|${surface}|${what}`;
  if (memo?.model === model && memo.key === key) return memo.dims;
  const hit = line && elevationDividerById(model, id, surface, what);
  const dims = line ? (hit ? dividerDims(hit) : []) : partDims(model, id, surface, what);
  memo = { model, key, dims };
  return dims;
}

const FONT = '12px sans-serif';
/** Levý dolní roh čísla kóty (obrazovka). */
const textAt = (v: Viewport, d: ElevationDim): Vec2 => {
  const [a, b] = [v.toScreen(d.a), v.toScreen(d.b)];
  return { x: (a.x + b.x) / 2 + 4, y: (a.y + b.y) / 2 - 4 };
};

export function drawElevationDims(ctx: CanvasRenderingContext2D, v: Viewport, dims: readonly ElevationDim[]) {
  for (const d of dims) {
    const [a, b, t] = [v.toScreen(d.a), v.toScreen(d.b), textAt(v, d)];
    ctx.strokeStyle = SELECT;
    ctx.fillStyle = SELECT;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    for (const p of [a, b]) ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    ctx.font = FONT;
    ctx.fillText(String(Math.round(d.mm)), t.x, t.y);
  }
}

/** Kóta, na jejíž číslo ukazuje myš (jen ve Výběru a jen přepisovatelná). */
export function dimAt(s: Session, v: Viewport, id: string, p: Vec2): ElevationDim | null {
  if (activeTool(s.elevationEdit) !== 'select') return null;
  const hit = elevationDims(s, s.model, id).find((d) => {
    const t = textAt(v, d);
    const w = String(Math.round(d.mm)).length * 7;
    return !!d.line && p.x >= t.x - 2 && p.x <= t.x + w + 2 && p.y >= t.y - 12 && p.y <= t.y + 3;
  });
  return hit ?? null;
}

/** Otevře přepis čísla kóty v místě `at` (rámeček okna); nová míra posune čáru jedním krokem Zpět. */
export function editElevationDim(s: Session, d: ElevationDim, at: Vec2) {
  const { line, pos } = d;
  if (!line || !pos) return;
  const shown = formatLength(d.mm);
  s.valueEdit = {
    at,
    value: shown,
    commit: changedOnly(shown, (text) => {
      const v = parseNumber(text);
      if (!(v > 0)) return s.toast('Míra musí být větší než 0 mm', 'bad');
      const b = line.panel.box;
      const to = pos(v);
      const [lo, hi] = line.boundary.dir === 'v' ? [b.u0, b.u1] : [b.v0, b.v1];
      if (to <= lo || to >= hi) return s.toast('S touto mírou by čára vyšla mimo plochu', 'bad');
      s.run('covering.moveDivider', moveDividerParams(s.model, line, { x: to, y: to }));
    }),
  };
  s.changed();
}
