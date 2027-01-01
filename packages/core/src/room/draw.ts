// Kresba místnosti v půdorysu (prvky stavby 9, katalog pohledů: číslo, název, plocha; výplň volitelně).
// Razítko = řádky textu podle položky kresby `room.stamp` (stamp-look.ts), velikost písma pevná na papíře
// (základ 29), barva, pero a výplň vždy z funkce grafiky (základy 11, 30): výplň dá barva kategorie
// (patro 1), styl, pravidlo nebo přepis místnosti. Neuzavřená místnost ukáže varování místo ploch.
import { decimalText } from '../geometry/round.ts';
import { roomHeights } from '../ceiling/zones.ts';
import { difference, keyhole } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { add, type Vec2 } from '../geometry/index.ts';
import type { GraphicsResult } from '../style/graphics.ts';
import type { PaperSizes, ResolvedEffect } from '../style/types.ts';
import type { RoomGeometry } from './geometry.ts';
import type { Model } from '../model/types.ts';
import { stampValue, type RoomStampField } from './stamp.ts';
import { stampLook, type StampLook, type StampSizes } from './stamp-look.ts';
import { drawRoomLeader } from './draw-leader.ts';
import type { Room } from './types.ts';

export { roomFacts } from './facts.ts';

const STATE_TEXT: Readonly<Record<RoomGeometry['state'], string | null>> = {
  ok: null,
  'not-enclosed': 'neuzavřená',
  'in-wall': 'bod ve stěně',
  redundant: 'nadbytečná',
  invalid: 'vadné údaje',
};

/** Údaje spočítané z obrysu – u neuzavřené místnosti je nahradí varování. */
const MEASURED: readonly RoomStampField[] = ['area', 'livingArea', 'utilityArea', 'perimeter', 'volume'];

/** Řádek razítka: text a zda je to číslo místnosti (větší písmo, tučně). */
export interface StampLine {
  readonly text: string;
  readonly number: boolean;
}

/** Mezera mezi plochou a světlou výškou na jednom řádku; jen v ní se řádek smí zalomit. */
const GAP = '  ';
const BREAK = / {2}(?=sv\. v\. )/;

/** Řádky razítka podle zapnutých údajů (v pořadí, prázdné vynechá), bez ohledu na šířku místnosti. */
export function stampLines(
  model: Model,
  r: Room,
  g: RoomGeometry,
  look: Pick<StampLook, 'fields' | 'ceilingHeight'>,
): StampLine[] {
  const warn = STATE_TEXT[g.state];
  // Místnost s podhledem: „36,00 m²  sv. v. 2 650“ (maketa podhledů), i když výška v údajích není.
  const lowered =
    look.ceilingHeight &&
    g.height < g.structureHeight &&
    !look.fields.includes('height') &&
    roomHeights(model, r).zones.some((z) => z.ceilingId || z.boxId);
  const tail = (f: RoomStampField) =>
    lowered && f === 'area' ? `${GAP}${stampValue(model, r, g, 'height') ?? ''}` : '';
  const lines = look.fields
    .filter((f) => !warn || !MEASURED.includes(f))
    .map((f) => ({ text: (stampValue(model, r, g, f) ?? '') + tail(f), number: f === 'number' }))
    .filter((l) => !!l.text);
  return warn ? [...lines, { text: warn, number: false }] : lines;
}

/** Střed razítka (mm modelu). */
export const stampCenter = (r: Room): Vec2 => r.stampAt ?? r.seed;

/** Výška písma řádku na papíře (mm): číslo, ostatní řádky. */
const textMm = (l: StampLine, k: StampSizes) => (l.number ? k.numberSize : k.size);

/** Volná šířka na obě strany od středu razítka po obrys místnosti; razítko mimo místnost ji nemá (null). */
function roomAround(c: Vec2, outline: readonly Vec2[]): number | null {
  const xs = outline
    .flatMap((a, i): number[] => {
      const b = outline[(i + 1) % outline.length] as Vec2;
      return a.y > c.y === b.y > c.y ? [] : [a.x + ((c.y - a.y) / (b.y - a.y)) * (b.x - a.x)];
    })
    .sort((p, q) => p - q);
  for (let i = 0; i + 1 < xs.length; i += 2) {
    const [x0, x1] = [xs[i] as number, xs[i + 1] as number];
    if (x0 <= c.x && c.x <= x1) return Math.min(c.x - x0, x1 - c.x);
  }
  return null;
}

/** Řádky razítka v měřítku: kde se plocha se světlou výškou do místnosti nevejde, jde výška na další řádek. */
export function fittedStampLines(
  model: Model,
  r: Room,
  g: RoomGeometry,
  look: StampLook,
  scale: number,
): StampLine[] {
  const free = roomAround(stampCenter(r), g.outline);
  return stampLines(model, r, g, look).flatMap((l) => {
    const wide = free !== null && (textWidth(l.text, textMm(l, look)) * scale) / 2 > free;
    return wide && !l.number ? l.text.split(BREAK).map((text) => ({ ...l, text })) : [l];
  });
}

/** Rozložení razítka v modelu: posun každého řádku od středu (mm) a poloviční šířka a výška. */
export function stampLayout(lines: readonly StampLine[], scale: number, sizes: StampSizes) {
  const rows = lines.map((l) => textMm(l, sizes) * scale * sizes.spacing);
  const total = rows.reduce((a, h) => a + h, 0);
  let top = total / 2;
  const dy = rows.map((h) => {
    const y = top - h / 2;
    top -= h;
    return y;
  });
  const widths = lines.map((l) => l.text.length * textMm(l, sizes) * scale * 0.6);
  return { dy, halfW: Math.max(0, ...widths) / 2, halfH: total / 2 };
}

/**
 * Podkroví (ČSN 73 4301, česká výkresová zvyklost): čárkovaná čára hranice světlé výšky 1,30 m s popisem
 * „h = 1,30“ u nejdelšího úseku; pero, typ čáry a barva z funkce grafiky (položka room.heightLine).
 */
function atticLines(
  r: Room,
  g: RoomGeometry,
  gx: GraphicsResult,
  paper: PaperSizes,
  scale: number,
): Primitive[] {
  const eff = gx.effect;
  const segs = g.attic?.limitLines ?? [];
  const item = gx.item('room.heightLine');
  if (!segs.length || !g.attic || !item || g.state === 'redundant') return [];
  const out: Primitive[] = segs.map(([a, b]) => ({
    kind: 'line',
    points: [a, b],
    closed: false,
    stroke: item.stroke,
    source: { elementId: r.id, role: 'čára 1,30 m' },
  }));
  const [a, b] = [...segs].sort(
    ([p, q], [s, t]) => Math.hypot(t.x - s.x, t.y - s.y) - Math.hypot(q.x - p.x, q.y - p.y),
  )[0] as readonly [Vec2, Vec2];
  let angle = Math.atan2(b.y - a.y, b.x - a.x);
  if (angle > Math.PI / 2) angle -= Math.PI;
  if (angle <= -Math.PI / 2) angle += Math.PI;
  // Popis nad čarou na straně bodu místnosti (do započítané části), ne přes čáru.
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  let n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
  if (n.x * (r.seed.x - m.x) + n.y * (r.seed.y - m.y) < 0) n = { x: -n.x, y: -n.y };
  const k = paper.roomText * scale * 0.9;
  out.push({
    kind: 'text',
    at: { x: m.x + n.x * k, y: m.y + n.y * k },
    text: `h = ${decimalText(g.attic.limit / 1000, 2)}`,
    heightMm: paper.roomText,
    angle,
    color: eff.lineColor,
    source: { elementId: r.id, role: 'čára 1,30 m' },
  });
  return out;
}

/** Výplň místnosti; místnosti uvnitř (`inside`) se vynechají. */
function floorFill(r: Room, g: RoomGeometry, eff: ResolvedEffect, inside: Outlines): Primitive[] {
  // Nadbytečná místnost prostor jen zdvojuje: barvu má ta, která ho ve výpisu počítá.
  if (!eff.fillColor || !g.outline.length || g.state === 'redundant') return [];
  const color = eff.fillColor;
  // Ostrovy (sloupy, komíny) jsou stěny – kreslí se přes výplň.
  const plain = [{ outer: g.outline, holes: [] }];
  return (inside.length ? difference(plain, inside) : plain).map((p) => ({
    kind: 'fill',
    polygon: p.holes.length ? keyhole(p) : p.outer,
    color,
    transparency: eff.transparency,
    source: { elementId: r.id, role: 'výplň místnosti' },
  }));
}

type Outlines = readonly (readonly Vec2[])[];

/** Razítko místnosti s odkazovou čarou (položky room.stamp a room.tagLeader). */
function drawStamp(model: Model, r: Room, g: RoomGeometry, scale: number, gx: GraphicsResult): Primitive[] {
  const look = stampLook(gx);
  if (!look.visible) return [];
  const lines = fittedStampLines(model, r, g, look, scale);
  const lay = stampLayout(lines, scale, look);
  const c = stampCenter(r);
  const text = lines.map((l, i): Primitive => ({
    kind: 'text',
    at: add(c, { x: 0, y: lay.dy[i] ?? 0 }),
    text: l.text,
    heightMm: textMm(l, look),
    angle: 0,
    ...(l.number && { bold: true }),
    ...(look.font && { font: look.font }),
    color: look.color,
    source: { elementId: r.id, role: l.number ? 'číslo místnosti' : 'razítko místnosti' },
  }));
  return [...text, ...drawRoomLeader(r, { c, ...lay }, scale, gx)];
}

export function drawRoom(
  model: Model,
  r: Room,
  g: RoomGeometry,
  scale: number,
  gx: GraphicsResult,
  inside: Outlines = [],
): Primitive[] {
  if (!gx.effect.visible) return [];
  return [
    ...floorFill(r, g, gx.effect, inside),
    ...atticLines(r, g, gx, model.display.paperSizes, scale),
    ...drawStamp(model, r, g, scale, gx),
  ];
}
