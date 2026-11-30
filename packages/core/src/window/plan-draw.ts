// Půdorysná značka okna a dveří (rozhodnutí 2, katalog okna-dveře 16, ČSN 01 3420): funkce ze stěny,
// typu a pohledu – nic se neukládá. Tři podrobnosti; pera a barvy jen z funkce grafiky (základ 11).
// Hrubá: obrys rámu a sklo, dveře křídlo a oblouk. Střední: ostění rámu v řezu, sklo, sloupky, parapety,
// křídlo a oblouk. Jemná: navíc profily křídel a zábradlí. Oblouk dveří, kování, parapety a popis zapíná
// styl (podprvky kresby, style/parts.ts).
import { readableAngle } from '../dimension/layout.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import type { Detail, PaperSizes, ResolvedEffect } from '../style/types.ts';
import { shapedGrid, viewedType } from './outline.ts';
import { bodyPoint, fillPlace } from './place.ts';
import { sillOutlines, sillRing } from './sill.ts';
import { planHardware } from './plan-hardware.ts';
import { partDefault, partVisible } from '../style/parts.ts';
import { box, line, panelMarks, type Ctx } from './plan-marks.ts';
import { stationAt } from '../opening/along.ts';
import { cutRelation } from '../opening/geometry.ts';
import { detailOf } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import { findWall } from '../wall/queries.ts';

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

/** Popis: značka typu, š × v, u okna parapet (vně stěny, písmo na papíře – základ 29). */
function label(c: Ctx, scale: number, sizes: PaperSizes, color: string): Primitive[] {
  const p = c.p;
  const st = stationAt(p.wall.path, (p.s0 + p.s1) / 2);
  const h = sizes.labelText;
  const gap = h * 1.5 * scale;
  const ang = readableAngle(st.tangent);
  const lines = [p.type.mark, `${Math.round(p.width)}/${Math.round(p.height)}`];
  if (p.type.kind === 'window' && p.opening.sill > 0) lines.push(`P ${Math.round(p.opening.sill)}`);
  return lines.map((text, i) => ({
    kind: 'text' as const,
    at: bodyPoint(p, p.width / 2, -gap - i * h * 1.4 * scale),
    text,
    heightMm: h,
    angle: ang,
    ...(i === 0 ? { bold: true } : {}),
    color,
    source: { elementId: c.id, role: 'popis okna' },
  }));
}

export interface FillDrawOptions {
  readonly detail: Detail;
  readonly scale: number;
  readonly sizes: PaperSizes;
  /** Rovina řezu nad podlažím (mm). */
  readonly cutPlane: number;
  /** Podprvky kresby stylu (style/parts.ts); chybí = výchozí podle podrobnosti. */
  readonly parts?: (key: string) => boolean;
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
  const j = 0;
  const fw = t.frame.width;
  const d0 = p.frameDepth;
  const d1 = d0 + t.frame.depth;
  const grid = shapedGrid(viewedType(t, p.fill.mirror, p.width, p.height));
  const out: Primitive[] = [];
  if (opt.detail === 'coarse') out.push(box(c, j, p.width - j, d0, d1, 'rám'));
  else {
    out.push(
      box(c, j, j + fw, d0, d1, 'rám', c.cut),
      box(c, p.width - j - fw, p.width - j, d0, d1, 'rám', c.cut),
    );
    for (const b of grid.layout.bars)
      if (b.dir === 'cols') out.push(box(c, b.rect.x0, b.rect.x1, d0, d1, 'sloupek', c.cut));
  }
  const on = opt.parts ?? ((key: string) => partDefault(key, opt.detail === 'coarse'));
  if (on('window.sills')) out.push(...sills(c));
  // Pole ve výšce řezu: jen ta, která rovinou řezu procházejí (u řad spodní pole).
  const level = (model.storeys[p.wall.storeyId]?.elevation ?? 0) + opt.cutPlane - p.bottom;
  const cutZ = Math.min(p.height - 1, Math.max(1, level));
  const cutPanels = grid.panels.filter((sp) => sp.rect.z0 <= cutZ && sp.rect.z1 >= cutZ);
  const panels = cutPanels.length ? cutPanels : grid.panels.filter((sp) => sp.rect.z0 <= 1);
  for (const sp of panels) {
    const swing = sp.panel.op === 'door' || sp.panel.op === 'door-slide';
    if (!swing || on('window.planSwing')) out.push(...panelMarks(c, sp, d0, d1, opt.detail));
    if (on('window.planHardware')) out.push(...planHardware(c, sp, d1));
  }
  if (opt.detail === 'fine') out.push(...railing(c, d0));
  if (on('window.label')) out.push(...label(c, opt.scale, opt.sizes, g.lineColor));
  return out;
}

/** Okno / dveře v pohledu: jen když otvor protíná rovinu řezu (jinak čárkovaný obrys otvoru). */
export function drawFillInView(model: Model, o: Opening, view: View, g: ResolvedEffect): Primitive[] {
  const host = findWall(model, o.hostId);
  if (!host || cutRelation(model, o, host, view.cutPlane) !== 'cut') return [];
  const detail = detailOf(model.display, view);
  const opt = {
    detail,
    scale: view.scale,
    sizes: model.display.paperSizes,
    cutPlane: view.cutPlane,
    parts: (key: string) => partVisible(model.display, view, key),
  };
  return drawFillPlan(model, o, g, opt);
}
