// Podklady situace: obrázky, kresba katastrální mapy, vrstevnice, názvy ulic a adresy (navrh-situace 3.2 až 3.4).
import type { Primitive } from '../drawing/primitives.ts';
import { readableAngle } from '../dimension/layout-text.ts';
import { textWidth } from '../drawing/text-width.ts';
import { sub, vec, type Vec2 } from '../geometry/index.ts';
import { terrainContours } from '../terrain/contours.ts';
import { clipLine } from '../terrain/cuzk/dxf-map.ts';
import type { JtskPoint } from '../terrain/types.ts';
import { imageName, imageOfBackdrop } from './backdrops.ts';
import { alongText, faded, netAreas, numberOption, seeThrough, type SiteCtx } from './draw-context.ts';
import { NETWORK_COLOR, NETWORK_ITEM } from './networks/draw-items.ts';
import {
  boxesMeet,
  boxFromPlan,
  boxOf,
  boxToPlan,
  cornersToPlan,
  inBox,
  toPlan,
  type PlanBox,
} from './frame.ts';
import { siteHouse } from './house.ts';
import { textBox } from './numbers.ts';
import type { Backdrop } from './types.ts';

/** Role obrázků sítí (vrstva PDF, předvýběr). */
export const NETWORK_ROLE = 'inženýrská síť';

export function image({ m, g, gx }: SiteCtx, b: Backdrop): Primitive[] {
  const img = imageOfBackdrop(m, b.id);
  if (!img?.data) return [];
  const net = img.layer && { layer: img.layer, item: gx.item(NETWORK_ITEM[img.layer]) };
  if (net && !net.item) return [];
  const color = net?.item?.stroke.color;
  const tint = net && color && color.toLowerCase() !== NETWORK_COLOR[net.layer] ? { tint: color } : {};
  return [
    {
      kind: 'image',
      polygon: cornersToPlan(g, img.box),
      src: img.data,
      transparency: 100 - b.strength,
      ...tint,
      source: { elementId: b.id, role: net ? NETWORK_ROLE : imageName(img).toLocaleLowerCase('cs') },
    },
  ];
}

const line = (points: readonly Vec2[], stroke: Extract<Primitive, { kind: 'line' }>['stroke'], role: string): Primitive => ({
  kind: 'line',
  points,
  closed: false,
  stroke,
  source: { role },
}); // prettier-ignore

/** Budovy, vnitřní kresba a značky katastrální mapy. */
export function cadastre({ m, g, gx, view, frame }: SiteCtx, b: Backdrop): Primitive[] {
  const map = m.site?.cadastre;
  if (!map) return [];
  const [ink, area, mark] = [gx.item('site.cadastreLine'), gx.item('site.building'), gx.item('site.mark')];
  const at = (p: JtskPoint) => toPlan(g, p);
  const marks = mark ? map.marks.map((x) => ({ x, p: at(x.at) })) : [];
  return [
    ...(area
      ? map.buildings.flatMap((rings) => netAreas(rings.map((r) => r.map(at)))).map((polygon): Primitive => ({ kind: 'fill', polygon, color: area.stroke.color, transparency: seeThrough(numberOption(area, 'cover', 34), b.strength), source: { role: 'budova katastru' } }))
      : []),
    ...(ink ? map.lines.map((l) => line(l.map(at), faded(ink.stroke, b.strength), 'katastrální mapa')) : []),
    ...marks
      .filter(({ p }) => !frame || inBox(p, frame, 2 * view.scale))
      .flatMap(({ x, p }) =>
        (map.symbols[x.symbol] ?? []).map((l) =>
          line(l.map(([dx, dy]) => vec(p.x + dx * view.scale, p.y + dy * view.scale)), faded((mark as NonNullable<typeof mark>).stroke, b.strength), 'značka katastru'),
        ),
      ),
  ]; // prettier-ignore
}

const lengthOf = (l: readonly Vec2[]) =>
  l.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - (l[i] as Vec2).x, p.y - (l[i] as Vec2).y), 0);

/** Místo na čáře (0,5 = střed) a směr textu podél ní, aby šel přečíst. */
function middle(l: readonly Vec2[], share = 0.5): { at: Vec2; angle: number } | null {
  let left = lengthOf(l) * share;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]] as [Vec2, Vec2];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d >= left && d > 0) {
      const t = left / d;
      return { at: vec(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t), angle: readableAngle(sub(b, a)) };
    }
    left -= d;
  }
  return null;
}

/** Části čáry ve výřezu kresby. */
const visible = ({ g, frame }: SiteCtx, l: readonly JtskPoint[]): Vec2[][] =>
  (frame ? clipLine(l, boxFromPlan(g, frame)) : [l]).map((part) => part.map((p) => toPlan(g, p)));

/** Rozteč vrstevnic pohledu (m). */
export const contourStep = ({ gx }: Pick<SiteCtx, 'gx'>): number =>
  numberOption(gx.item('site.contour'), 'step', 1);

/** „247,5“ */
const height = (z: number) => String(Math.round(z * 100) / 100).replace('.', ',');

export function contours(c: SiteCtx, b: Backdrop): Primitive[] {
  const terrain = c.m.site?.terrain;
  const [thin, thick] = [c.gx.item('site.contour'), c.gx.item('site.contourMajor')];
  if (!terrain || !(thin || thick)) return [];
  const paper = c.gx.item('site.numberPad')?.stroke.color;
  const [h, k] = [numberOption(thick, 'size', 1.8) * c.text, c.view.scale];
  const texts: Primitive[] = [];
  const lines = terrainContours(terrain, contourStep(c)).flatMap(({ z, major, line: l }) => {
    const item = major ? (thick ?? thin) : thin;
    if (!item) return [];
    const stroke = faded(item.stroke, b.strength);
    return visible(c, l).map((part) => {
      const label = height(z);
      const room = major && thick && lengthOf(part) > (textWidth(label, h) + 12) * k;
      const spot = room ? middle(part) : null;
      if (spot)
        texts.push(...alongText(spot.at, label, spot.angle, { h, k, color: stroke.color, paper, role: 'výška vrstevnice' })); // prettier-ignore
      return line(part, stroke, 'vrstevnice');
    });
  });
  return [...lines, ...texts];
}

/** Obálka textu šířky `w` podél čáry; `pad` = místo kolem. */
function slanted({ at, angle }: { at: Vec2; angle: number }, w: number, pad: number): PlanBox {
  const x = (w * Math.abs(Math.cos(angle))) / 2 + pad;
  const y = (w * Math.abs(Math.sin(angle))) / 2 + pad;
  return { min: vec(at.x - x, at.y - y), max: vec(at.x + x, at.y + y) };
}

/** Kam podél ulice název zkusit, od středu ke koncům. */
const SHARES = [0.5, 0.35, 0.65, 0.2, 0.8] as const;

/** Název každé ulice jednou, na nejdelším viditelném úseku. */
export function streets(c: SiteCtx, b: Backdrop, taken: readonly PlanBox[]): Primitive[] {
  const item = c.gx.item('site.street');
  if (!item) return [];
  const best = new Map<string, Vec2[]>();
  for (const s of c.m.site?.names?.streets ?? [])
    for (const part of visible(c, s.line))
      if (lengthOf(part) > lengthOf(best.get(s.name) ?? [])) best.set(s.name, part);
  const h = numberOption(item, 'size', 2.5) * c.text;
  const color = faded(item.stroke, b.strength).color;
  const paper = c.onPhoto ? c.gx.item('site.numberPad')?.stroke.color : undefined;
  const own = siteHouse(c.m, c.g)?.box;
  const house = own ? [own] : [];
  return [...best].flatMap(([name, part]) => {
    const [w, l] = [textWidth(name, h) * c.view.scale, lengthOf(part)];
    if (l < w * 0.7) return [];
    const spots = SHARES.flatMap((t) => middle(part, t) ?? []);
    const clear = (boxes: readonly PlanBox[]) =>
      spots.find((p) => !boxes.some((o) => boxesMeet(o, slanted(p, w, h * c.view.scale))));
    // Ulice vedoucí přes stavbu: název se posune podél ulice, jinak by pod stavbou zmizel. Číslům parcel se vyhne, jde-li to.
    const spot = clear([...house, ...taken]) ?? clear(house);
    if (!spot) return [];
    return alongText(spot.at, name, spot.angle, { h, k: c.view.scale, color, paper, role: 'název ulice' });
  });
}

/** Čísla domů; číslo, které by krylo číslo parcely nebo jinou adresu, se vynechá. */
export function addresses(c: SiteCtx, b: Backdrop, taken: readonly PlanBox[]): Primitive[] {
  const item = c.gx.item('site.address');
  if (!item) return [];
  const h = numberOption(item, 'size', 1.5) * c.text;
  const color = faded(item.stroke, b.strength).color;
  const paper = c.onPhoto ? c.gx.item('site.numberPad')?.stroke.color : undefined;
  const boxes = [...taken];
  return (c.m.site?.names?.addresses ?? []).flatMap(({ text, at: q }) => {
    const at = toPlan(c.g, q);
    const box = textBox(at, text, h * c.view.scale);
    if ((c.frame && !inBox(at, c.frame)) || boxes.some((o) => boxesMeet(o, box))) return [];
    boxes.push(box);
    return alongText(at, text, 0, { h, k: c.view.scale, color, paper, role: 'adresa' });
  });
}

/** Rozsah všech obrázků dohromady (výřez pohledu bez ořezu). */
export const imagesBox = ({ m, g }: Pick<SiteCtx, 'm' | 'g'>, ids: readonly string[]): PlanBox | null =>
  boxOf(ids.flatMap((id) => {
    const i = imageOfBackdrop(m, id);
    const b = i && boxToPlan(g, i.box);
    return b ? [b.min, b.max] : [];
  })); // prettier-ignore
