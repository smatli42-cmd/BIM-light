// Kresba pohledu Situace (navrh-situace kap. 6, etapa S1): podklady v pořadí ze seznamu, nad nimi stavba, čísla parcel,
// severka a uvedení zdroje. Barvy, pera a velikosti dává funkce grafiky (základy 11, 32).
import { group, type SkipLog } from '../draw-guard/skip-log.ts';
import { COVER_ROLE, type Primitive, type Stroke } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { blendColor } from '../style/hatch-graphics.ts';
import type { Parcel, ParcelRole } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { imageOfBackdrop, viewBackdrops } from './backdrops.ts';
import { credit, north, pad, SITE_ROLE } from './corner.ts';
import { boxOf, boxToPlan, corners, toPlan, type PlanBox } from './frame.ts';
import { HOUSE_NUMBER, siteHouse, zeroLevel } from './house.ts';
import { numberLayout, type NumberLayout, type NumberSizes, type PlacedNumber } from './numbers.ts';
import { BOUNDARIES, NUMBERS, type Backdrop } from './types.ts';

const BOUNDARY_ITEM = {
  subject: 'site.subject',
  affected: 'site.affected',
  neighbour: 'site.neighbour',
} as const;
/** Číslo stavby (mm na papíře). */
const HOUSE_TEXT = 2.5;

const facts = (id: string): ElementFacts => ({
  id,
  category: 'terrain',
  discipline: '',
  status: 'existing',
  variant: 'main',
  typeId: '',
  materialIds: [],
});

interface Ctx {
  readonly m: Model;
  readonly view: View;
  readonly gx: ElementGraphics;
  /** Leží pod právě kreslenou vrstvou viditelný snímek? */
  readonly onPhoto: boolean;
  /** Zvětšení textů (obrazovka), na papíře 1. */
  readonly text: number;
}

/** Kresba pro obrazovku: texty zvětšené, ať jdou číst i z dálky; severku a zdroj ukazuje okno. Papír = bez voleb. */
export interface SiteScreen {
  readonly text: number;
}

const faded = (s: Stroke, strength: number): Stroke =>
  strength >= 100 ? s : { ...s, color: blendColor(s.color, 100 - strength) };

function image(c: Ctx, b: Backdrop): Primitive[] {
  const img = imageOfBackdrop(c.m, b.id);
  if (!img?.data) return [];
  const polygon = corners(boxToPlan(c.m.project.georef, img.box));
  return [
    { kind: 'image', polygon, src: img.data, transparency: 100 - b.strength, source: { elementId: b.id, role: 'letecký snímek' } },
  ]; // prettier-ignore
}

const loops = (m: Model, p: Parcel, stroke: Stroke, role: string): Primitive[] =>
  p.rings.map((r) => ({
    kind: 'line',
    points: r.map((q) => toPlan(m.project.georef, q)),
    closed: true,
    stroke,
    source: { elementId: p.id, role },
  }));

function boundaries({ m, gx, onPhoto }: Ctx, b: Backdrop): Primitive[] {
  const parcels = m.site?.parcels ?? [];
  const casing = onPhoto ? gx.item('site.casing')?.stroke : null;
  const plain = gx.item('site.boundary')?.stroke;
  const own = (role: ParcelRole) => {
    const stroke = gx.item(BOUNDARY_ITEM[role])?.stroke ?? plain;
    const list = parcels.filter((p) => p.role === role);
    return stroke ? list.flatMap((p) => loops(m, p, faded(stroke, b.strength), 'hranice parcely')) : [];
  };
  return [
    ...(casing ? parcels.flatMap((p) => loops(m, p, faded(casing, b.strength), 'lem hranice')) : []),
    ...(plain
      ? parcels
          .filter((p) => !p.role)
          .flatMap((p) => loops(m, p, faded(plain, b.strength), 'hranice parcely'))
      : []),
    // Řešený pozemek nahoře: společná hranice je jeho barvou.
    ...own('neighbour'),
    ...own('affected'),
    ...own('subject'),
  ];
}

function number(c: Ctx, n: PlacedNumber, strength: number): Primitive[] {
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
  const of = (key: 'site.number' | 'site.subjectNumber', d: number) =>
    Number(gx.item(key)?.options['size'] ?? d);
  return { normal: of('site.number', 2), subject: of('site.subjectNumber', 2.5) };
}

/** Grafika situace v pohledu. */
export const siteGraphics = (m: Model, view: View): ElementGraphics =>
  resolveGraphics(m.display, view, facts(m.site?.id ?? ''));

/** Rozmístění čísel pohledu; vypnutá čísla = nic. `text` = zvětšení na obrazovce. */
export function siteNumbers(m: Model, view: View, text = 1): NumberLayout {
  const on = viewBackdrops(m, view).some((b) => b.id === NUMBERS && b.visible);
  const { normal, subject } = numberSizes(siteGraphics(m, view));
  return on
    ? numberLayout(m, view, { normal: normal * text, subject: subject * text })
    : { shown: [], dropped: [] };
}

function house({ m, view, gx, text: k }: Ctx): Primitive[] {
  const h = siteHouse(m);
  const line = gx.item('site.house');
  if (!h) return [];
  const area = gx.item('site.houseFill');
  const source = { role: 'stavba' };
  const text = (dy: number, t: string, heightMm: number, bold: boolean): Primitive => ({
    ...{
      kind: 'text',
      at: vec(h.center.x, h.center.y + dy * k * view.scale),
      text: t,
      heightMm: heightMm * k,
      angle: 0,
    },
    ...(bold && { bold }),
    color: gx.item('site.number')?.stroke.color ?? line?.stroke.color ?? gx.effect.lineColor,
    source,
  });
  const zero = zeroLevel(m);
  return [
    ...(area
      ? h.outlines.map((o): Primitive => ({ kind: 'fill', polygon: o, color: area.stroke.color, transparency: 0, source: { role: COVER_ROLE } }))
      : []),
    ...(line
      ? h.outlines.map((o): Primitive => ({ kind: 'line', points: o, closed: true, stroke: line.stroke, source }))
      : []),
    ...(line ? [text(zero ? 1.7 : 0, HOUSE_NUMBER, HOUSE_TEXT, true)] : []),
    ...(line && zero ? [text(-1.9, zero, 2, false)] : []),
  ]; // prettier-ignore
}

/** Výřez kresby: ořez pohledu, jinak viditelné snímky, jinak okolí stavby. */
export function siteFrame(m: Model, view: View): PlanBox | null {
  if (view.crop) return view.crop;
  const images = viewBackdrops(m, view)
    .filter((b) => b.visible)
    .flatMap((b) => imageOfBackdrop(m, b.id) ?? []);
  const g = m.project.georef;
  const boxes = images.map((i) => boxToPlan(g, i.box));
  if (boxes.length) return boxOf(boxes.flatMap((b) => [b.min, b.max]));
  const rings = (m.site?.parcels ?? []).flatMap((p) => p.rings[0]?.map((q) => toPlan(g, q)) ?? []);
  return boxOf(rings) ?? siteHouse(m)?.box ?? null;
}

/** Kresba situace: odspodu podklady, stavba nad nimi; čísla nahoře v seznamu jdou i nad stavbu. */
export function drawSitePlan(m: Model, view: View, log?: SkipLog, screen?: SiteScreen): Primitive[] {
  const text = screen?.text ?? 1;
  const gx = siteGraphics(m, view);
  const list = viewBackdrops(m, view).filter((b) => b.visible);
  const top = list[0]?.id === NUMBERS ? list[0] : null;
  const out: Primitive[] = [];
  let onPhoto = false;
  const add = (b: Backdrop) => {
    const c = { m, view, gx, onPhoto, text };
    if (b.id === BOUNDARIES) out.push(...boundaries(c, b));
    else if (b.id === NUMBERS)
      out.push(...siteNumbers(m, view, text).shown.flatMap((n) => number(c, n, b.strength)));
    else {
      out.push(...image(c, b));
      onPhoto = true;
    }
  };
  if (gx.effect.visible) [...list].reverse().forEach((b) => b !== top && add(b));
  const c = { m, view, gx, onPhoto, text };
  // Stavba z vadné stěny se vynechá, podklady zůstanou (draw-guard/skip-log.ts).
  out.push(...group(log, 'wall', () => house(c)));
  if (top && gx.effect.visible) add(top);
  const frame = siteFrame(m, view);
  if (!frame || screen) return out;
  const k = view.scale;
  out.push(
    ...north(gx, vec(frame.max.x - 8 * k, frame.max.y - 10 * k), 5 * k),
    ...credit(m, view, gx, frame),
  );
  return out;
}
