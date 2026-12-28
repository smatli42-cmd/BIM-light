// Text a popiska 2D kresby (STAV-interier 2, 3): rozvržení v měřítku pohledu – výška písma je v mm na papíře
// (základ 29), na výkrese tedy výška × měřítko. Šířka textu je odhad (písmo zná až vykreslení): 0,6 výšky
// na znak, stačí pro výběr a délku poličky popisky.
import type { Vec2 } from '../geometry/index.ts';
import type { DraftShape } from './types.ts';

/** Výchozí výška písma textu a popisky (mm na papíře, ČSN EN ISO 3098: 2,5). */
export const DRAFT_TEXT_HEIGHT = 2.5;
const CHAR = 0.6;
/** Mezera textu nad poličkou a přesah poličky za text (mm na papíře). */
const GAP = 1;

/** Měřítko pohledu nebo řezu (GraphicView ho v typu nenese; pohled i řez ho mají). */
export const viewScale = (view: object): number => {
  const s = (view as { scale?: unknown }).scale;
  return typeof s === 'number' && s > 0 ? s : 1;
};

type TextShape = Extract<DraftShape, { kind: 'text' | 'label' }>;

export const isTextShape = (s: DraftShape): s is TextShape => s.kind === 'text' || s.kind === 'label';

/** Šířka textu na výkrese (mm modelu). */
export const textWidth = (text: string, height: number, scale: number) =>
  Math.max(1, text.length) * height * CHAR * scale;

/** Polička popisky (od zalomení na stranu od hrotu) a kotva textu nad ní. */
export function labelLayout(s: Extract<DraftShape, { kind: 'label' }>, scale: number) {
  const dir = s.elbow.x >= s.tip.x ? 1 : -1;
  const w = textWidth(s.text, s.height, scale) + 2 * GAP * scale;
  const end = { x: s.elbow.x + dir * w, y: s.elbow.y };
  const textAt = { x: (s.elbow.x + end.x) / 2, y: s.elbow.y + (GAP + s.height / 2) * scale };
  return { shelf: [s.elbow, end] as [Vec2, Vec2], textAt };
}

/** Účaří textu (spodek písmen bez dolních tahů) v měřítku pohledu; vložný bod je uprostřed výšky. */
export const textBaseline = (s: { readonly at: Vec2; readonly height: number }, scale: number): number =>
  s.at.y - (s.height * scale) / 2;

/** Posun levého okraje textu od vložného bodu (× šířka) podle zarovnání. */
const ALIGN_SHIFT = { left: 0, center: 0.5, right: 1 } as const;

/** Obdélník, který text zabírá na výkrese (výběr klikem a rámečkem). */
export function textBox(s: TextShape, scale: number): Vec2[] {
  const h = s.height * scale;
  const w = textWidth(s.text, s.height, scale);
  const shift = s.kind === 'text' ? ALIGN_SHIFT[s.align ?? 'left'] : 0;
  const [x0, y0] =
    s.kind === 'text'
      ? [s.at.x - shift * w, s.at.y - h / 2]
      : ((l) => [l.textAt.x - w / 2, l.textAt.y - h / 2])(labelLayout(s, scale));
  return [
    { x: x0, y: y0 },
    { x: x0 + w, y: y0 },
    { x: x0 + w, y: y0 + h },
    { x: x0, y: y0 + h },
  ];
}
