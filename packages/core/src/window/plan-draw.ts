// Půdorysná značka okna a dveří (rozhodnutí 2, katalog okna-dveře 16, ČSN 01 3420): funkce ze stěny,
// typu a pohledu – nic se neukládá. Co se kreslí a jakou čarou, řídí položky kresby `window.*` / `door.*`
// (NZ3, window/draw-items.ts) z funkce grafiky (základ 11). Okno: značka podle vzoru uživatele 2026-12-10
// (plan-symbol.ts). Dveře: rám jako obrys nebo profily, křídlo s obloukem / spojnicí pod zvoleným úhlem,
// profily křídel, kování, parapety; popisky (kroužek O01, čára šířka / výška u dveří – plan-tags.ts).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { shapedGrid, viewedType, type ShapedGrid } from './outline.ts';
import { fillPlace } from './place.ts';
import { sillOutlines, sillRing } from './sill.ts';
import { planHardware } from './plan-hardware.ts';
import { tagSpot } from './opening-label.ts';
import { drawOpeningLabel } from './plan-tags.ts';
import { box, DEFAULT_SWING, line, panelMarks, type Ctx, type DoorSwing } from './plan-marks.ts';
import { fillPrefix } from './fill-items.ts';
import { windowSymbol } from './plan-symbol.ts';
import { shadingPlan } from './shading/plan.ts';
import { openingPlanCut } from '../opening/plan-cut.ts';
import type { View } from '../view/types.ts';
import { findWall } from '../wall/queries.ts';
import { cutGraphics, type ElementGraphics } from '../style/graphics.ts';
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

function railing(c: Ctx, d0: number, st: Stroke): Primitive[] {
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
      st,
    ),
  ];
}

/** Popisky zapnuté stylem: kolečko s označením u oken (u dveří volitelně) a šířka / výška v ose dveří. */
function labels(model: Model, o: Opening, c: Ctx, scale: number, gr: ElementGraphics): Primitive[] {
  const { kind } = c.p.type;
  const spots = [...(kind === 'door' ? (['door.label'] as const) : []), tagSpot(kind)];
  return spots.flatMap((spot) => (gr.item(spot) ? drawOpeningLabel(model, o, spot, c, scale) : []));
}

export interface FillDrawOptions {
  readonly scale: number;
  /** Rovina řezu nad podlažím (mm). */
  readonly cutPlane: number;
}

/**
 * Okno / dveře v rovině řezu (otvor přerušuje stěnu). Co a jak se kreslí, určují položky kresby
 * `window.*` / `door.*` (NZ3) z funkce grafiky prvku – podrobnost ani styl generátor nezná.
 */
export function drawFillPlan(
  model: Model,
  o: Opening,
  gr: ElementGraphics,
  opt: FillDrawOptions,
): Primitive[] {
  const p = fillPlace(model, o);
  if (!p) return [];
  // Pole ve výšce řezu: jen ta, která rovinou řezu procházejí (u řad spodní pole).
  const level = (model.storeys[p.wall.storeyId]?.elevation ?? 0) + opt.cutPlane - p.bottom;
  const gc = level > 0 && level < p.height ? cutGraphics(gr) : gr;
  const g = gc.effect;
  const c: Ctx = {
    p,
    id: o.id,
    cut: { pen: g.cutPen, color: g.lineColor, lineType: g.lineType },
    thin: { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType },
  };
  const t = p.type;
  const pre = fillPrefix(t.kind);
  const grid = shapedGrid(viewedType(t, p.fill.mirror, p.width, p.height));
  const cutZ = Math.min(p.height - 1, Math.max(1, level));
  const out: Primitive[] = [];
  if (t.kind === 'window') {
    // Značka okna podle vzoru uživatele 2026-12-10 (plan-symbol.ts).
    const sym = {
      cutZ,
      sash: !!gr.item('window.planSash'),
      hardware: !!gr.item('window.planHardware'),
      sills: !!gr.item('window.sills'),
      opening: gr.item('window.planOpening')?.stroke ?? null,
      tilt: tiltOf(gr.item('window.planTilt')),
      frame: gc.item('window.planFrame')?.stroke ?? null,
      glass: gc.item('window.planGlass')?.stroke ?? null,
    };
    out.push(...windowSymbol(c, grid, sym));
  } else out.push(...doorPlan(c, grid, cutZ, gc));
  // Rám dosedá přímo na ostění, spára se nekreslí (pokyn uživatele 2026-11-30).
  const rail = gr.item(`${pre}.railing`);
  if (rail) out.push(...railing(c, p.frameDepth, rail.stroke));
  const text = model.display.paperSizes.labelText;
  out.push(...shadingPlan(model, o, c, gr, pre, { scale: opt.scale, cutZ: level, text }));
  out.push(...labels(model, o, c, opt.scale, gr));
  return out;
}

/** Otevírání dveří z položky door.planSwing (tvar, úhel 15–180°); skrytá položka = null. */
function swingOf(it: ItemLine | null): DoorSwing | null {
  if (!it) return null;
  const { swing, angle } = it.options;
  const shape = swing === 'line' || swing === 'none' ? swing : 'arc';
  const deg = typeof angle === 'number' ? Math.min(180, Math.max(15, angle)) : 90;
  return { shape, angle: deg, stroke: it.stroke };
}

/** Rám dveří (položka door.planFrame): obrys tenkou čarou, nebo ostění a sloupky čarou řezu. */
function doorFrame(c: Ctx, grid: ShapedGrid, it: ItemLine | null): Primitive[] {
  if (!it) return [];
  const p = c.p;
  const fw = p.type.frame.width;
  const [d0, d1] = [p.frameDepth, p.frameDepth + p.type.frame.depth];
  if (it.options.form === 'outline') return [box(c, 0, p.width, d0, d1, 'rám')];
  const out = [
    box(c, 0, fw, d0, d1, 'rám', it.stroke),
    box(c, p.width - fw, p.width, d0, d1, 'rám', it.stroke),
  ];
  for (const b of grid.layout.bars)
    if (b.dir === 'cols') out.push(box(c, b.rect.x0, b.rect.x1, d0, d1, 'sloupek', it.stroke));
  return out;
}

/** Dveře v rovině řezu: rám, sloupky, parapety, křídla s obloukem a kování. */
function doorPlan(c: Ctx, grid: ShapedGrid, cutZ: number, gr: ElementGraphics): Primitive[] {
  const d0 = c.p.frameDepth;
  const d1 = d0 + c.p.type.frame.depth;
  const out = doorFrame(c, grid, gr.item('door.planFrame'));
  if (gr.item('door.sills')) out.push(...sills(c));
  const swing = swingOf(gr.item('door.planSwing'));
  const marks = { swing: swing ?? DEFAULT_SWING, sash: gr.item('door.planSash')?.stroke ?? null };
  const hardware = !!gr.item('door.planHardware');
  const cutPanels = grid.panels.filter((sp) => sp.rect.z0 <= cutZ && sp.rect.z1 >= cutZ);
  const panels = cutPanels.length ? cutPanels : grid.panels.filter((sp) => sp.rect.z0 <= 1);
  for (const sp of panels) {
    const leaf = sp.panel.op === 'door' || sp.panel.op === 'door-slide';
    if (!leaf || swing) out.push(...panelMarks(c, sp, d0, d1, marks));
    if (hardware) out.push(...planHardware(c, sp, d1));
  }
  return out;
}

/**
 * Okno / dveře v pohledu: jen když otvor v půdorysu stěnu přeruší (jinak čárkovaný obrys otvoru). Okno
 * nad rovinou řezu se kreslí ve zvednuté rovině (opening/plan-cut.ts, STAV-rovina-rezu).
 */
export function drawFillInView(model: Model, o: Opening, view: View, gr: ElementGraphics): Primitive[] {
  const host = findWall(model, o.hostId);
  if (!host) return [];
  const cut = openingPlanCut(model, o, view.cutPlane, host);
  if (cut.relation !== 'cut') return [];
  const opt = { scale: view.scale, cutPlane: cut.height };
  return drawFillPlan(model, o, gr, opt);
}

/** Vyklápění z položky kresby: čára a hloubka (volba depth, mm). */
function tiltOf(it: ItemLine | null | undefined): { stroke: Stroke; depth: number } | null {
  if (!it) return null;
  const d = it.options.depth;
  return { stroke: it.stroke, depth: typeof d === 'number' && d > 0 ? d : 0 };
}
