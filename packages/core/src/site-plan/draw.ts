// Kresba pohledu Situace (navrh-situace kap. 6, etapa S1): podklady v pořadí ze seznamu, nad nimi stavba, čísla parcel,
// severka a uvedení zdroje. Barvy, pera a velikosti dává funkce grafiky (základy 11, 32).
import { group, type SkipLog } from '../draw-guard/skip-log.ts';
import { COVER_ROLE, type Primitive, type Stroke } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { blendColor } from '../style/hatch-graphics.ts';
import type { Parcel, ParcelRole } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { imageOfBackdrop, viewBackdrops } from './backdrops.ts';
import { siteCredit } from './credit.ts';
import { boxOf, boxToPlan, corners, toPlan, type PlanBox } from './frame.ts';
import { HOUSE_NUMBER, siteHouse, zeroLevel } from './house.ts';
import { numberLayout, type NumberLayout, type NumberSizes, type PlacedNumber } from './numbers.ts';
import { BOUNDARIES, NUMBERS, type Backdrop } from './types.ts';

/** Role, které okno programu ukazuje v rohu místo v kresbě. */
export const SITE_ROLE = { north: 'severka', credit: 'uvedení zdroje', number: 'číslo parcely' } as const;
const BOUNDARY_ITEM = {
  subject: 'site.subject',
  affected: 'site.affected',
  neighbour: 'site.neighbour',
} as const;
/** Text ±0,000 a zdroje (mm na papíře). */
const SMALL = 1.8;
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

const pad = (box: PlanBox, color: string, id?: string): Primitive => ({
  kind: 'fill',
  polygon: corners(box),
  color,
  transparency: 15,
  source: { role: COVER_ROLE, ...(id && { elementId: id }) },
});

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

/** Rozmístění čísel pohledu; vypnutá čísla = nic. */
export function siteNumbers(m: Model, view: View): NumberLayout {
  const on = viewBackdrops(m, view).some((b) => b.id === NUMBERS && b.visible);
  return on ? numberLayout(m, view, numberSizes(siteGraphics(m, view))) : { shown: [], dropped: [] };
}

function house({ m, view, gx }: Ctx): Primitive[] {
  const h = siteHouse(m);
  const line = gx.item('site.house');
  if (!h) return [];
  const area = gx.item('site.houseFill');
  const source = { role: 'stavba' };
  const text = (dy: number, t: string, heightMm: number, bold: boolean): Primitive => ({
    ...{ kind: 'text', at: vec(h.center.x, h.center.y + dy * view.scale), text: t, heightMm, angle: 0 },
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

/** Severka (šipka k severu v kružnici a písmeno S), střed `c`, poloměr `r` mm situace. */
function north(gx: ElementGraphics, c: Vec2, r: number): Primitive[] {
  const ink = gx.item('site.north')?.stroke;
  if (!ink) return [];
  const source = { role: SITE_ROLE.north };
  const at = (x: number, y: number) => vec(c.x + x * r, c.y + y * r);
  const circle = Array.from({ length: 36 }, (_, i) =>
    at(Math.cos((i * Math.PI) / 18), Math.sin((i * Math.PI) / 18)),
  );
  const arrow = [at(0, 0.9), at(0.42, -0.62), at(0, -0.3), at(-0.42, -0.62)];
  const paper = gx.item('site.numberPad')?.stroke.color;
  return [
    ...(paper
      ? [{ kind: 'fill' as const, polygon: circle, color: paper, transparency: 0, source: { role: COVER_ROLE } }]
      : []),
    { kind: 'line', points: circle, closed: true, stroke: ink, source },
    { kind: 'fill', polygon: arrow, color: ink.color, transparency: 0, source },
    { kind: 'text', at: at(0, 1.45), text: 'S', heightMm: 2.5, angle: 0, bold: true, color: ink.color, source },
  ]; // prettier-ignore
}

/** Uvedení zdroje v levém dolním rohu výřezu; skrýt nejde, barvu bere z čísel. */
function credit(c: Ctx, frame: PlanBox): Primitive[] {
  const text = siteCredit(c.m, c.view);
  if (!text) return [];
  const k = c.view.scale;
  const color = c.gx.item('site.number')?.stroke.color ?? c.gx.effect.lineColor;
  const [x, y] = [frame.min.x + 2 * k, frame.min.y + 2.5 * k];
  const box = { min: vec(x - k, y - 1.5 * k), max: vec(x + (textWidth(text, SMALL) + 1) * k, y + 1.5 * k) };
  const paper = c.gx.item('site.numberPad')?.stroke.color;
  return [
    ...(paper ? [pad(box, paper)] : []),
    { kind: 'text', at: vec(x, y), text, heightMm: SMALL, angle: 0, align: 'left', color, source: { role: SITE_ROLE.credit } },
  ]; // prettier-ignore
}

/** Kresba situace: odspodu podklady, stavba nad nimi; čísla nahoře v seznamu jdou i nad stavbu. */
export function drawSitePlan(m: Model, view: View, log?: SkipLog): Primitive[] {
  const gx = siteGraphics(m, view);
  const list = viewBackdrops(m, view).filter((b) => b.visible);
  const top = list[0]?.id === NUMBERS ? list[0] : null;
  const out: Primitive[] = [];
  let onPhoto = false;
  const add = (b: Backdrop) => {
    const c = { m, view, gx, onPhoto };
    if (b.id === BOUNDARIES) out.push(...boundaries(c, b));
    else if (b.id === NUMBERS)
      out.push(...siteNumbers(m, view).shown.flatMap((n) => number(c, n, b.strength)));
    else {
      out.push(...image(c, b));
      onPhoto = true;
    }
  };
  if (gx.effect.visible) [...list].reverse().forEach((b) => b !== top && add(b));
  const c = { m, view, gx, onPhoto };
  // Stavba z vadné stěny se vynechá, podklady zůstanou (draw-guard/skip-log.ts).
  out.push(...group(log, 'wall', () => house(c)));
  if (top && gx.effect.visible) add(top);
  const frame = siteFrame(m, view);
  if (!frame) return out;
  const k = view.scale;
  out.push(...north(gx, vec(frame.max.x - 8 * k, frame.max.y - 10 * k), 5 * k), ...credit(c, frame));
  return out;
}
