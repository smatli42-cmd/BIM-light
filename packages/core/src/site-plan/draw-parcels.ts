// Parcely v situaci: hranice, barevné plochy podle vztahu ke stavbě, čísla a popis řešeného pozemku (navrh-situace
// 6.5 až 6.7).
import { COVER_ROLE, type Primitive, type Stroke } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { vec } from '../geometry/index.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { Parcel, ParcelRole } from '../terrain/types.ts';
import { pad, SITE_ROLE } from './corner.ts';
import { faded, netAreas, numberOption, seeThrough, type SiteCtx } from './draw-context.ts';
import { boxOf, toPlan, type PlanFrame } from './frame.ts';
import type { NumberSizes, PlacedNumber } from './numbers.ts';
import type { Backdrop } from './types.ts';

const BOUNDARY_ITEM = {
  subject: 'site.subject',
  affected: 'site.affected',
  neighbour: 'site.neighbour',
} as const;
const FILL_ITEM = {
  subject: 'site.subjectFill',
  affected: 'site.affectedFill',
  neighbour: 'site.neighbourFill',
} as const;

const loops = (g: PlanFrame, p: Parcel, stroke: Stroke, role: string): Primitive[] =>
  p.rings.map((r) => ({
    kind: 'line',
    points: r.map((q) => toPlan(g, q)),
    closed: true,
    stroke,
    source: { elementId: p.id, role },
  }));

export function boundaries({ m, g, gx, onPhoto }: SiteCtx, b: Backdrop): Primitive[] {
  const parcels = m.site?.parcels ?? [];
  const casing = onPhoto ? gx.item('site.casing')?.stroke : null;
  const plain = gx.item('site.boundary')?.stroke;
  const own = (role: ParcelRole) => {
    const stroke = gx.item(BOUNDARY_ITEM[role])?.stroke ?? plain;
    const list = parcels.filter((p) => p.role === role);
    return stroke ? list.flatMap((p) => loops(g, p, faded(stroke, b.strength), 'hranice parcely')) : [];
  };
  return [
    ...(casing ? parcels.flatMap((p) => loops(g, p, faded(casing, b.strength), 'lem hranice')) : []),
    ...(plain
      ? parcels
          .filter((p) => !p.role)
          .flatMap((p) => loops(g, p, faded(plain, b.strength), 'hranice parcely'))
      : []),
    // Řešený pozemek nahoře: společná hranice je jeho barvou.
    ...own('neighbour'),
    ...own('affected'),
    ...own('subject'),
  ];
}

/** Barvy pozemků: plocha podle vztahu ke stavbě a obrys řešeného pozemku, i když jsou hranice parcel vypnuté. */
export function plotFills({ m, g, gx }: SiteCtx, b: Backdrop): Primitive[] {
  const outline = gx.item('site.subject')?.stroke;
  const of = (role: ParcelRole) => (m.site?.parcels ?? []).filter((p) => p.role === role);
  const fills = (role: ParcelRole) => {
    const item = gx.item(FILL_ITEM[role]);
    if (!item) return [];
    const transparency = seeThrough(numberOption(item, 'cover', 10), b.strength);
    return of(role).flatMap((p): Primitive[] => {
      const rings = p.rings.map((r) => r.map((q) => toPlan(g, q)));
      const own = {
        color: item.stroke.color,
        transparency,
        source: { elementId: p.id, role: 'plocha pozemku' },
      };
      return netAreas(rings).map((polygon) => ({ kind: 'fill', polygon, ...own }));
    });
  };
  return [
    ...fills('neighbour'),
    ...fills('affected'),
    ...fills('subject'),
    ...(outline ? of('subject').flatMap((p) => loops(g, p, faded(outline, b.strength), 'hranice parcely')) : []),
  ]; // prettier-ignore
}

export function number(c: SiteCtx, n: PlacedNumber, strength: number): Primitive[] {
  const line = c.gx.item(n.parcel.role === 'subject' ? 'site.subjectNumber' : 'site.number');
  if (!line) return [];
  const id = n.parcel.id;
  const back = c.onPhoto ? c.gx.item('site.numberPad') : null;
  const leader = n.leader ? c.gx.item('site.leader') : null;
  return [
    ...(leader
      ? [{ kind: 'line' as const, points: [n.origin, n.at], closed: false, stroke: leader.stroke, source: { elementId: id, role: 'odkazová čára čísla' } }]
      : []),
    ...(back || leader ? [pad(n.box, (back ?? c.gx.item('site.numberPad'))?.stroke.color ?? line.stroke.color, id)] : []),
    {
      kind: 'text',
      at: n.at,
      text: n.parcel.number,
      heightMm: n.heightMm,
      angle: 0,
      ...(n.parcel.role === 'subject' && { bold: true }),
      color: faded(line.stroke, strength).color,
      source: { elementId: id, role: SITE_ROLE.number },
    },
  ]; // prettier-ignore
}

/** Velikosti čísel podle stylu a pohledu (mm na papíře). */
export function numberSizes(gx: ElementGraphics): NumberSizes {
  const of = (key: 'site.number' | 'site.subjectNumber', d: number) => numberOption(gx.item(key), 'size', d);
  return { normal: of('site.number', 2), subject: of('site.subjectNumber', 2.5) };
}

const CALLOUT = 'řešený pozemek';

/** Popis „řešený pozemek“ s odkazovou čarou (C.1, kde je pozemek malý); ustoupí okraji výřezu. */
export function callout({ m, g, gx, view, frame, text: big }: SiteCtx): Primitive[] {
  const item = gx.item('site.callout');
  const rings = (m.site?.parcels ?? []).flatMap((p) => (p.role === 'subject' ? [p.rings[0] ?? []] : []));
  const box = boxOf(rings.flat().map((q) => toPlan(g, q)));
  if (!item || !box) return [];
  const [k, h] = [view.scale * big, numberOption(item, 'size', 3)];
  const width = (textWidth(CALLOUT, h) * 1.15 + 2) * k;
  const mid = vec((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2);
  // Vpravo dole; u pravého nebo dolního okraje výřezu na druhou stranu.
  const right = !frame || box.max.x + 30 * k + width < frame.max.x;
  const down = !frame || box.min.y - 22 * k > frame.min.y;
  const [sx, sy] = [right ? 1 : -1, down ? -1 : 1];
  const from = vec(right ? box.max.x : box.min.x, mid.y);
  const bend = vec(from.x + sx * 28 * k, from.y + sy * 15 * k);
  const end = vec(bend.x + sx * width, bend.y);
  const [x0, x1] = [Math.min(bend.x, end.x), Math.max(bend.x, end.x)];
  const paper = gx.item('site.numberPad')?.stroke.color;
  const source = { role: 'popis pozemku' };
  return [
    ...(paper
      ? [pad({ min: vec(x0, bend.y), max: vec(x1, bend.y + h * 1.7 * k) }, paper)]
      : []),
    { kind: 'line', points: [from, bend, end], closed: false, stroke: item.stroke, source },
    { kind: 'text', at: vec((x0 + x1) / 2, bend.y + h * 0.85 * k), text: CALLOUT, heightMm: h * big, angle: 0, bold: true, color: item.stroke.color, source },
  ]; // prettier-ignore
}

/** Výplň, která zakryje podklady pod sebou. */
export const cover = (polygon: Extract<Primitive, { kind: 'fill' }>['polygon'], color: string): Primitive => ({
  kind: 'fill',
  polygon,
  color,
  transparency: 0,
  source: { role: COVER_ROLE },
}); // prettier-ignore
