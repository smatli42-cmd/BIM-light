// Popisky oken a dveří v půdorysu (pokyn uživatele 2026-11-30, vzor uživatele, ČSN 01 3420 / česká praxe):
// okno – kroužek s označením (O01…) před vnějším lícem v ose okna a odkazová čára do okna; dveře – čára
// vedená středem otvoru přes tloušťku stěny, podél ní šířka dveří (průchod mezi zárubní) a výška otvoru.
// Velikosti na papíře (základ 29), pera a barva z funkce grafiky. Polohu kroužku jde posunout (tagOffset).
import { readableAngle } from '../dimension/layout.ts';
import { formatDimension } from '../dimension/format.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { add, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import type { PaperSizes } from '../style/types.ts';
import { bodyPoint, fillPlace, type FillPlace } from './place.ts';
import type { Ctx } from './plan-marks.ts';
import { tagOf } from './tags.ts';

/** Průměr kroužku jako násobek výšky textu popisu (vzor: kroužek kolem „O01“). */
const RING = 3.2;
/** Mezera mezi vnějším lícem a kroužkem na papíře (mm). */
const GAP = 3;

export interface TagGeometry {
  readonly center: Vec2;
  /** Poloměr kroužku v mm modelu. */
  readonly r: number;
  /** Konec odkazové čáry v okně. */
  readonly anchor: Vec2;
  readonly text: string;
}

/** Výchozí střed kroužku (před vnějším lícem v ose okna) bez posunu. */
function defaultCenter(p: FillPlace, r: number, scale: number): Vec2 {
  return bodyPoint(p, p.width / 2, -(r + GAP * scale));
}

/** Poloha popisky okna / dveří v půdorysu (pro kresbu i výběr / tažení). */
export function tagGeometry(model: Model, o: Opening, scale: number, sizes: PaperSizes): TagGeometry | null {
  const p = fillPlace(model, o);
  const text = tagOf(model, o);
  if (!p || !text) return null;
  const r = (RING * sizes.labelText * scale) / 2;
  const off = o.fill?.tagOffset ?? { x: 0, y: 0 };
  return {
    center: add(defaultCenter(p, r, scale), off),
    r,
    anchor: bodyPoint(p, p.width / 2, p.frameDepth + p.type.frame.depth / 2),
    text,
  };
}

const circle = (c: Vec2, r: number): Vec2[] =>
  Array.from({ length: 32 }, (_, i) => ({
    x: c.x + r * Math.cos((i * Math.PI) / 16),
    y: c.y + r * Math.sin((i * Math.PI) / 16),
  }));

/** Kroužek s označením a odkazová čára (čára končí na kroužku). */
export function tagPrims(c: Ctx, g: TagGeometry, sizes: PaperSizes, color: string): Primitive[] {
  const src = { elementId: c.id, role: 'popiska okna' };
  const d = sub(g.anchor, g.center);
  const len = Math.hypot(d.x, d.y);
  const out: Primitive[] = [
    { kind: 'line', points: circle(g.center, g.r), closed: true, stroke: c.thin, source: src },
    { kind: 'text', at: g.center, text: g.text, heightMm: sizes.labelText, angle: 0, color, source: src },
  ];
  if (len > g.r + 1)
    out.push({
      kind: 'line',
      points: [add(g.center, mul(norm(d), g.r)), g.anchor],
      closed: false,
      stroke: c.thin,
      source: src,
    });
  return out;
}

/** Šířka dveří = průchod mezi zárubní (u šablony 900 − 2 × 50 = 800). */
export const doorWidth = (p: FillPlace): number => p.width - 2 * p.type.frame.width;

/**
 * Popiska dveří: čára středem otvoru kolmo ke stěně (z vnějšku přes tloušťku na stranu otvírání), nad
 * čarou šířka dveří, pod čarou výška otvoru – text podél čáry, čitelně.
 */
export function doorLabelPrims(c: Ctx, scale: number, sizes: PaperSizes, color: string): Primitive[] {
  const p = c.p;
  const h = sizes.labelText;
  const texts = [formatDimension(doorWidth(p)), formatDimension(p.height)];
  const textLen = Math.max(...texts.map((t) => t.length)) * 0.62 * h * scale;
  const x = p.width / 2;
  const a = bodyPoint(p, x, -GAP * scale);
  const b = bodyPoint(p, x, p.thickness + textLen + 2 * GAP * scale);
  const mid = bodyPoint(p, x, p.thickness + GAP * scale + textLen / 2);
  const dir = norm(sub(b, a));
  const angle = readableAngle(dir);
  // „Nad“ čarou = vlevo od směru čtení.
  const up = { x: -Math.sin(angle), y: Math.cos(angle) };
  const off = 0.8 * h * scale;
  const src = { elementId: c.id, role: 'popiska dveří' };
  const text = (t: string, k: number): Primitive => ({
    kind: 'text',
    at: add(mid, mul(up, k * off)),
    text: t,
    heightMm: h,
    angle,
    color,
    source: src,
  });
  return [
    { kind: 'line', points: [a, b], closed: false, stroke: c.thin, source: src },
    text(texts[0] as string, 1),
    text(texts[1] as string, -1),
  ];
}
