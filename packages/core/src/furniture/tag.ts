// Popiska nábytku jako kolečko (zadání uživatele 2026-12-22, STAV-interier „Popiska nábytku v kolečku“): v kolečku
// označení kusu, další údaje v řádcích vedle něj; střed kolečka mimo obrys kusu = odkazová čára od kolečka
// k obrysu (jde vypnout `leader: false`). Tady je jen rozvržení – obrys kusu dodá piece-outline.ts, živé údaje
// label.ts. Velikosti v mm na papíře (základ 29) jsou na jednom místě, převezme je editor popisek.
import type { DraftShape } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { pointInPolygon } from '../selection/pick.ts';

/** Velikosti popisky v kolečku (mm na papíře). */
export interface TagSize {
  /** Průměr kolečka; delší označení ho zvětší. */
  readonly diameter: number;
  /** Nejmenší mezera mezi textem a kolečkem. */
  readonly pad: number;
  /** Mezera mezi kolečkem a řádky vedle něj. */
  readonly gap: number;
  /** Řádkování dalších údajů (× výška písma). */
  readonly lineSpacing: number;
}

/** Průměr jako kroužek popisky okna O01 (3,2 × výška popisu 2,5 mm). */
export const FURNITURE_TAG_SIZE: TagSize = { diameter: 8, pad: 0.5, gap: 1, lineSpacing: 1.6 };

/** Obsah popisky: označení do kolečka, další řádky a obrys kusu v souřadnicích výkresu (null = kus tu není). */
export interface TagContent {
  readonly mark: string;
  readonly rows: readonly string[];
  readonly piece: PieceOutline | null;
}

export interface PieceOutline {
  readonly outline: readonly Vec2[];
  readonly center: Vec2;
}

export type LabelShape = Extract<DraftShape, { kind: 'label' }>;
/** Popiska nábytku; `tag` = živý obsah (jen v paměti, do modelu se neukládá – label.ts). */
export type TagShape = LabelShape & { readonly tag?: TagContent };

export const isTagShape = (s: DraftShape): s is TagShape => s.kind === 'label' && !!s.link;

/** Oddělovač údajů v uloženém textu popisky („A01 – Šatní skříň“). */
export const FIELD_SEPARATOR = ' – ';

/** Obsah bez živých údajů (smazaný kus, výkres): označení = první údaj uloženého textu. */
function storedContent(s: TagShape): TagContent {
  const i = s.text.indexOf(FIELD_SEPARATOR);
  if (i < 0) return { mark: s.text, rows: [], piece: null };
  return { mark: s.text.slice(0, i), rows: [s.text.slice(i + FIELD_SEPARATOR.length)], piece: null };
}

export const tagContent = (s: TagShape): TagContent => s.tag ?? storedContent(s);

/** Šířka znaků v násobcích výšky písma (výška = verzálka); úzké a široké znaky zvlášť. */
const CHAR = { narrow: 0.4, wide: 1.2, normal: 0.8 } as const;
export function markWidth(text: string, height: number): number {
  let w = 0;
  for (const c of text)
    w += ".,:;'il|I ".includes(c) ? CHAR.narrow : 'MWmw%'.includes(c) ? CHAR.wide : CHAR.normal;
  return w * height;
}

export interface TagRow {
  readonly at: Vec2;
  readonly text: string;
}

/** Rozvržení v mm modelu. */
export interface FurnitureTagLayout {
  readonly center: Vec2;
  readonly r: number;
  readonly mark: string;
  readonly rows: readonly TagRow[];
  readonly align: 'left' | 'right';
  /** Odkazová čára od okraje kolečka k obrysu kusu; null = uvnitř kusu, vypnutá nebo bez kusu. */
  readonly leader: readonly [Vec2, Vec2] | null;
}

/** Bod obrysu na spojnici od `from` ke středu kusu (nejbližší k `from`). */
function outlinePoint(from: Vec2, p: PieceOutline): Vec2 {
  const d = { x: p.center.x - from.x, y: p.center.y - from.y };
  let best = 1;
  p.outline.forEach((a, i) => {
    const b = p.outline[(i + 1) % p.outline.length] as Vec2;
    const e = { x: b.x - a.x, y: b.y - a.y };
    const den = d.x * e.y - d.y * e.x;
    if (Math.abs(den) < 1e-9) return;
    const q = { x: a.x - from.x, y: a.y - from.y };
    const t = (q.x * e.y - q.y * e.x) / den;
    const u = (q.x * d.y - q.y * d.x) / den;
    if (t >= 0 && t < best && u >= -1e-9 && u <= 1 + 1e-9) best = t;
  });
  return { x: from.x + d.x * best, y: from.y + d.y * best };
}

/** Střed kolečka leží mimo obrys kusu (rozhoduje o odkazové čáře). */
export const tagOutside = (center: Vec2, piece: PieceOutline | null): boolean =>
  !!piece && piece.outline.length > 2 && !pointInPolygon(center, piece.outline);

export function furnitureTagLayout(
  s: TagShape,
  scale: number,
  size: TagSize = FURNITURE_TAG_SIZE,
): FurnitureTagLayout {
  const { mark, rows, piece } = tagContent(s);
  const center = s.elbow;
  const need = Math.hypot(markWidth(mark, s.height) / 2, s.height / 2) + size.pad;
  const r = Math.max(size.diameter / 2, need) * scale;
  let leader: [Vec2, Vec2] | null = null;
  if (piece && s.leader !== false && tagOutside(center, piece)) {
    const end = outlinePoint(center, piece);
    const len = Math.hypot(end.x - center.x, end.y - center.y);
    const k = r / (len || 1);
    // Kolečko, které obrys protíná, čáru nemá kam nakreslit.
    if (len > r + 1)
      leader = [{ x: center.x + (end.x - center.x) * k, y: center.y + (end.y - center.y) * k }, end];
  }
  // Řádky na straně od kusu, ať přes ně nevede odkazová čára.
  const left = !!leader && leader[1].x > center.x + 1;
  const step = s.height * size.lineSpacing * scale;
  return {
    center,
    r,
    mark,
    align: left ? 'right' : 'left',
    leader,
    rows: rows.map((text, i) => ({
      text,
      at: {
        x: center.x + (left ? -1 : 1) * (r + size.gap * scale),
        y: center.y + ((rows.length - 1) / 2 - i) * step,
      },
    })),
  };
}

const RING_SIDES = 32;
export const tagRing = (l: FurnitureTagLayout): Vec2[] =>
  Array.from({ length: RING_SIDES }, (_, i) => ({
    x: l.center.x + l.r * Math.cos((2 * Math.PI * i) / RING_SIDES),
    y: l.center.y + l.r * Math.sin((2 * Math.PI * i) / RING_SIDES),
  }));

/** Plochy popisky pro výběr klikem a rámečkem: kolečko a obdélník řádků vedle něj. */
export function tagAreas(s: TagShape, l: FurnitureTagLayout, scale: number): Vec2[][] {
  const h = (s.height * scale) / 2;
  const [first, last] = [l.rows[0], l.rows[l.rows.length - 1]];
  if (!first || !last) return [tagRing(l)];
  const w = Math.max(...l.rows.map((x) => markWidth(x.text, s.height))) * scale;
  const [x0, x1] = l.align === 'left' ? [first.at.x, first.at.x + w] : [first.at.x - w, first.at.x];
  const [y0, y1] = [last.at.y - h, first.at.y + h];
  const box = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
  return [tagRing(l), box];
}
