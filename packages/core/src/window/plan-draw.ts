// Půdorysná značka okna a dveří (rozhodnutí 2, katalog okna-dveře 16, ČSN 01 3420): funkce ze stěny,
// typu a pohledu – nic se neukládá. Tři podrobnosti; pera a barvy jen z funkce grafiky (základ 11).
// Okno: značka podle vzoru uživatele 2026-12-10 (plan-symbol.ts). Dveře – hrubá: obrys rámu, křídlo
// a oblouk. Střední: ostění rámu v řezu, sklo, sloupky, parapety, křídlo a oblouk. Jemná: navíc profily křídel a zábradlí. Oblouk dveří, kování, parapety a popisky
// (kroužek O01 u oken, čára šířka / výška u dveří – plan-tags.ts) zapíná styl (podprvky kresby, style/parts.ts).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import type { Detail, PaperSizes, ResolvedEffect } from '../style/types.ts';
import { shapedGrid, viewedType, type ShapedGrid } from './outline.ts';
import { fillPlace } from './place.ts';
import { sillOutlines, sillRing } from './sill.ts';
import { planHardware } from './plan-hardware.ts';
import { doorLabelPrims, tagGeometry, tagPrims } from './plan-tags.ts';
import { partDefault, partVisible } from '../style/parts.ts';
import { box, line, panelMarks, type Ctx } from './plan-marks.ts';
import { windowSymbol } from './plan-symbol.ts';
import { openingPlanCut } from '../opening/plan-cut.ts';
import { detailOf } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { findWall } from '../wall/queries.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { ItemLine } from '../style/items/types.ts';

/** Parapety: obrys z jádra (rovný / podle oblouku stěny), stejný jako 3D a pohled. */
function sills(c: Ctx): Primitive[] {
  return sillOutlines(c.p).map((s) => ({
    kind: 'line',
    points: sillRing(s),
    closed: true,
    stroke: c.thin,
    source: { elementId: c.id, role: s.side === 'inner' ? 'vnitřní parapet' : 'vnější parapet' },
  }));
}

function railing(c: Ctx, d0: number): Primitive[] {
  const t = c.p.type;
  if (!t.railing) return [];
  const v = d0 > 60 ? d0 / 2 : -60;
  return [
    line(
      c,
      [
        [0, v],
        [c.p.width, v],
      ],
      'zábradlí',
    ),
  ];
}

/** Popisky (pokyn uživatele 2026-11-30): kroužek s označením u oken (u dveří volitelně), čára dveří. */
function labels(
  model: Model,
  o: Opening,
  c: Ctx,
  opt: FillDrawOptions,
  on: (key: string) => boolean,
  color: string,
): Primitive[] {
  const door = c.p.type.kind === 'door';
  const out: Primitive[] = [];
  if (door && on('window.doorLabel')) out.push(...doorLabelPrims(c, opt.scale, opt.sizes, color));
  if (on(door ? 'window.doorTag' : 'window.tag')) {
    const g = tagGeometry(model, o, opt.scale, opt.sizes);
    if (g) out.push(...tagPrims(c, g, opt.sizes, color));
  }
  return out;
}

export interface FillDrawOptions {
  readonly detail: Detail;
  readonly scale: number;
  readonly sizes: PaperSizes;
  /** Rovina řezu nad podlažím (mm). */
  readonly cutPlane: number;
  /** Podprvky kresby stylu (style/parts.ts); chybí = výchozí podle podrobnosti. */
  readonly parts?: (key: string) => boolean;
  /** Čára naznačení otevírání okna (položka window.planOpening z funkce grafiky); chybí = nekreslí se. */
  readonly opening?: Stroke | null;
  /** Vyklápění okna (položka window.planTilt): čára a hloubka; chybí = nekreslí se. */
  readonly tilt?: { readonly stroke: Stroke; readonly depth: number } | null;
}

/** Okno / dveře v rovině řezu (otvor přerušuje stěnu). */
export function drawFillPlan(model: Model, o: Opening, g: ResolvedEffect, opt: FillDrawOptions): Primitive[] {
  const p = fillPlace(model, o);
  if (!p) return [];
  const c: Ctx = {
    p,
    id: o.id,
    cut: { pen: g.cutPen, color: g.lineColor, lineType: g.lineType },
    thin: { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType },
  };
  const t = p.type;
  // Rám dosedá přímo na ostění, spára se nekreslí (pokyn uživatele 2026-11-30).
  const d0 = p.frameDepth;
  const grid = shapedGrid(viewedType(t, p.fill.mirror, p.width, p.height));
  const on = opt.parts ?? ((key: string) => partDefault(key, opt.detail === 'coarse'));
  // Pole ve výšce řezu: jen ta, která rovinou řezu procházejí (u řad spodní pole).
  const level = (model.storeys[p.wall.storeyId]?.elevation ?? 0) + opt.cutPlane - p.bottom;
  const cutZ = Math.min(p.height - 1, Math.max(1, level));
  const out: Primitive[] = [];
  if (t.kind === 'window') {
    // Značka okna podle vzoru uživatele 2026-12-10 (plan-symbol.ts).
    const sym = {
      detail: opt.detail,
      cutZ,
      sash: on('window.planSash'),
      hardware: on('window.planHardware'),
      sills: on('window.sills'),
      opening: opt.opening ?? null,
      tilt: opt.tilt ?? null,
    };
    out.push(...windowSymbol(c, grid, sym));
  } else out.push(...doorPlan(c, grid, cutZ, on, opt.detail));
  if (opt.detail === 'fine') out.push(...railing(c, d0));
  out.push(...labels(model, o, c, opt, on, g.lineColor));
  return out;
}

/** Dveře v rovině řezu: rám, sloupky, parapety, křídla s obloukem a kování. */
function doorPlan(
  c: Ctx,
  grid: ShapedGrid,
  cutZ: number,
  on: (key: string) => boolean,
  detail: Detail,
): Primitive[] {
  const p = c.p;
  const j = 0;
  const fw = p.type.frame.width;
  const d0 = p.frameDepth;
  const d1 = d0 + p.type.frame.depth;
  const out: Primitive[] = [];
  if (detail === 'coarse') out.push(box(c, j, p.width - j, d0, d1, 'rám'));
  else {
    out.push(
      box(c, j, j + fw, d0, d1, 'rám', c.cut),
      box(c, p.width - j - fw, p.width - j, d0, d1, 'rám', c.cut),
    );
    for (const b of grid.layout.bars)
      if (b.dir === 'cols') out.push(box(c, b.rect.x0, b.rect.x1, d0, d1, 'sloupek', c.cut));
  }
  if (on('window.sills')) out.push(...sills(c));
  const cutPanels = grid.panels.filter((sp) => sp.rect.z0 <= cutZ && sp.rect.z1 >= cutZ);
  const panels = cutPanels.length ? cutPanels : grid.panels.filter((sp) => sp.rect.z0 <= 1);
  for (const sp of panels) {
    const swing = sp.panel.op === 'door' || sp.panel.op === 'door-slide';
    if (!swing || on('window.planSwing')) out.push(...panelMarks(c, sp, d0, d1, detail));
    if (on('window.planHardware')) out.push(...planHardware(c, sp, d1));
  }
  return out;
}

/**
 * Okno / dveře v pohledu: jen když otvor v půdorysu stěnu přeruší (jinak čárkovaný obrys otvoru). Okno
 * nad rovinou řezu se kreslí ve zvednuté rovině (opening/plan-cut.ts, STAV-rovina-rezu).
 */
export function drawFillInView(model: Model, o: Opening, view: View, gr: ElementGraphics): Primitive[] {
  const g = gr.effect;
  const host = findWall(model, o.hostId);
  if (!host) return [];
  const cut = openingPlanCut(model, o, view.cutPlane, host);
  if (cut.relation !== 'cut') return [];
  const detail = detailOf(model.display, view);
  const opt = {
    detail,
    scale: view.scale,
    sizes: model.display.paperSizes,
    cutPlane: cut.height,
    parts: (key: string) => partVisible(model.display, view, key),
    opening: gr.item('window.planOpening')?.stroke ?? null,
    tilt: tiltOf(gr.item('window.planTilt')),
  };
  return drawFillPlan(model, o, g, opt);
}

/** Vyklápění z položky kresby: čára a hloubka (volba depth, mm). */
function tiltOf(it: ItemLine | null | undefined): { stroke: Stroke; depth: number } | null {
  if (!it) return null;
  const d = it.options.depth;
  return { stroke: it.stroke, depth: typeof d === 'number' && d > 0 ? d : 0 };
}
