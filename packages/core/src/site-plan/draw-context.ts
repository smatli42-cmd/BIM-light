// Společné pro kresbu situace: grafika, souřadnice pohledu a drobné tvary (základy 11, 32).
import { difference, keyhole } from '../covering/polygon.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import { blendColor } from '../style/hatch-graphics.ts';
import type { View } from '../view/types.ts';
import { COVER_ROLE } from '../drawing/primitives.ts';
import type { PlanBox, PlanFrame } from './frame.ts';

export interface SiteCtx {
  readonly m: Model;
  readonly view: View;
  readonly gx: ElementGraphics;
  /** Souřadnice pohledu (sever, nebo dům nahoře). */
  readonly g: PlanFrame;
  /** Výřez kresby (mm situace); null = bez výřezu. */
  readonly frame: PlanBox | null;
  /** Leží pod právě kreslenou vrstvou viditelný obrázek? */
  readonly onPhoto: boolean;
  /** Zvětšení textů (obrazovka), na papíře 1. */
  readonly text: number;
}

const facts = (id: string): ElementFacts => ({
  id,
  category: 'terrain',
  discipline: '',
  status: 'existing',
  variant: 'main',
  typeId: '',
  materialIds: [],
});

/** Grafika situace v pohledu. */
export const siteGraphics = (m: Model, view: View): ElementGraphics =>
  resolveGraphics(m.display, view, facts(m.site?.id ?? ''));

/** Čára zeslabená podle síly podkladu. */
export const faded = (s: Stroke, strength: number): Stroke =>
  strength >= 100 ? s : { ...s, color: blendColor(s.color, 100 - strength) };

export const numberOption = (
  item: { readonly options: Readonly<Record<string, unknown>> } | null | undefined,
  key: string,
  d: number,
): number => Number(item?.options[key] ?? d);

/** Průhlednost výplně (%) z volby Krytí a síly podkladu. */
export const seeThrough = (cover: number, strength = 100): number => 100 - (cover * strength) / 100;

/** Text psaný podél čáry na světlém podkladu; `h` výška na papíře, `k` mm situace na mm papíru. */
export function alongText(
  at: Vec2,
  text: string,
  angle: number,
  look: { h: number; k: number; color: string; paper?: string | undefined; role: string; id?: string },
): Primitive[] {
  const { h, k, color, paper, role, id } = look;
  const [w2, h2] = [(textWidth(text, h) / 2 + 0.3 * h) * k, h * 0.7 * k];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const p = (x: number, y: number) => vec(at.x + x * c - y * s, at.y + x * s + y * c);
  const own = id ? { elementId: id } : {};
  return [
    ...(paper
      ? [{ kind: 'fill' as const, polygon: [p(-w2, -h2), p(w2, -h2), p(w2, h2), p(-w2, h2)], color: paper, transparency: 0, source: { ...own, role: COVER_ROLE } }]
      : []),
    { kind: 'text', at, text, heightMm: h, angle, color, source: { ...own, role } },
  ]; // prettier-ignore
}

/** Plochy k vyplnění: obrys bez děr (dvůr budovy, pozemek uvnitř pozemku). */
export const netAreas = ([outer, ...holes]: readonly (readonly Vec2[])[]): (readonly Vec2[])[] =>
  !outer ? [] : holes.length ? difference([{ outer, holes: [] }], holes).map(keyhole) : [outer];
