// Kresba popisu skladby (česká výkresová praxe, ČSN 01 3420; pokyn uživatele 2026-11-28): popiska má vždy
// stejný tvar – nahoře kolečko s číslem konstrukce, z něj svislá čára dolů a z ní vodorovné čárky k řádkům
// vrstev (vpravo nebo vlevo); odkazová čára vychází vždy dole ze svislé čáry a přes zadané body protne
// konstrukci kolmo. Řádky zarovnané vlevo / na střed / vpravo kotvou textu (písmo měří až vykreslení, jádro
// šířku jen odhaduje). Čáry, písmo a řádkování z položek kresby `compositionTag.*` (základy 11, 29); viditelnost podle skupiny anotací (základ 28).
import type { Primitive, PrimitiveSource, Stroke } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { circle, textWidth } from '../level-dim/terrain.ts';
import type { Model } from '../model/types.ts';
import { annotationFacts } from '../section/facts.ts';
import type { Section } from '../section/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { cleanFontName } from '../style/drawing-font.ts';
import { annotationState } from '../view/effective.ts';
import { tagLayout, type TagLayout } from './content.ts';
import type { CompositionTag, CompositionTagOptions } from './types.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import { viewShows } from '../view/hidden.ts';
import { refShown } from '../view/ref-shown.ts';

/** Velikosti popisu na papíře: výška písma (mm) a řádkování (× výška). */
type TagSize = Pick<CompositionTagLook, 'textSize' | 'spacing'>;

/** Vzhled popisu z položek kresby `compositionTag.*`; null = část se nekreslí. */
export interface CompositionTagLook {
  readonly visible: boolean;
  readonly line: Stroke | null;
  readonly text: string | null;
  readonly textSize: number;
  readonly spacing: number;
  readonly font: string | null;
}

export function compositionTagLook(m: Model, s: Section, tag: CompositionTag): CompositionTagLook {
  const facts = annotationFacts(tag.id, 'label', { kind: 'compositionTag' }, tag.annotationLayerId);
  const g = resolveGraphics(m.display, s, facts);
  const text = g.itemState('compositionTag.text');
  return {
    visible: g.effect.visible,
    line: g.item('compositionTag.line')?.stroke ?? null,
    text: text.visible ? text.color : null,
    textSize: Number(text.options['size']),
    spacing: Number(text.options['spacing']),
    font: cleanFontName(String(text.options['font'] ?? '')),
  };
}

/** Rozměry popisu v mm modelu: výška písma, řádek, poloměr kolečka, čárka k řádku, mezera. */
function metrics(look: TagSize, scale: number) {
  const th = look.textSize * scale;
  return { th, lh: th * look.spacing, r: th * 0.95, tick: th * 0.9, gap: th * 0.3 };
}
type Metrics = ReturnType<typeof metrics>;

/** Hlava popisky nad koncem čáry: výšky řádků (shora dolů), horní konec svislé čáry, střed kolečka. */
function head(l: TagLayout, k: Metrics) {
  const n = l.lines.length;
  const top = l.end.y + k.lh * n;
  return {
    ys: l.lines.map((_, i) => l.end.y + k.lh * (n - i - 0.5)),
    top,
    center: l.mark !== null ? vec(l.end.x, top + k.r) : null,
  };
}

/** Blok řádků: bližší okraj u svislé čáry, odhad šířky (nejdelší řádek), směr (+1 vpravo). */
function block(l: TagLayout, side: CompositionTagOptions['side'], k: Metrics) {
  const dir = side === 'right' ? 1 : -1;
  const near = l.end.x + dir * (k.tick + k.gap);
  const width = Math.max(0, ...l.lines.map((t) => textWidth(t, k.th)));
  return { dir, near, far: near + dir * width, width };
}

/** Obdélník popisky (kolečko, svislá čára, řádky) pro výběr a tažení: x0, x1, y0, y1 v mm modelu. */
export function tagTextBox(l: TagLayout, side: CompositionTagOptions['side'], look: TagSize, scale: number) {
  const k = metrics(look, scale);
  const h = head(l, k);
  const b = block(l, side, k);
  const x = [l.end.x - k.r, l.end.x + k.r, b.far];
  return { x0: Math.min(...x), x1: Math.max(...x), y0: l.end.y, y1: h.center ? h.center.y + k.r : h.top };
}

interface Painter {
  readonly line: (points: Vec2[], role: string, closed?: boolean) => Primitive[];
  readonly text: (at: Vec2, t: string, role: string, align?: 'left' | 'center' | 'right') => Primitive[];
}

function painter(id: string, look: CompositionTagLook): Painter {
  const source = (role: string): PrimitiveSource => ({ dimensionId: id, role });
  const { line, text } = look;
  return {
    line: (points, role, closed = false) =>
      line ? [{ kind: 'line', points, closed, stroke: line, source: source(role) }] : [],
    text: (at, t, role, align) =>
      text
        ? [
            {
              kind: 'text',
              at,
              text: t,
              heightMm: look.textSize,
              angle: 0,
              color: text,
              ...(look.font && { font: look.font }),
              source: source(role),
              ...(align ? { align } : {}),
            },
          ]
        : [],
  };
}

/** Řádky vrstev s čárkami od svislé čáry; kotva textu podle zarovnání (u čáry vždy přesně). */
function drawRows(tag: CompositionTag, l: TagLayout, k: Metrics, p: Painter): Primitive[] {
  const h = head(l, k);
  const b = block(l, tag.side, k);
  const x = l.end.x;
  const left = b.dir > 0 ? b.near : b.far;
  const right = b.dir > 0 ? b.far : b.near;
  const at = tag.align === 'left' ? left : tag.align === 'right' ? right : (left + right) / 2;
  return l.lines.flatMap((t, i) => {
    const y = h.ys[i] as number;
    const w = textWidth(t, k.th);
    // Bližší okraj řádku k čáře (u zarovnání od čáry dál odhad) – čárka k němu dosáhne.
    const edge =
      tag.align === 'center'
        ? at - (b.dir * w) / 2
        : (tag.align === 'left') === b.dir > 0
          ? at
          : at - b.dir * w;
    const end = b.dir * (edge - b.dir * k.gap - x) > k.tick ? edge - b.dir * k.gap : x + b.dir * k.tick;
    return [
      ...p.line([vec(x, y), vec(end, y)], 'čárka řádku'),
      ...p.text(vec(at, y), t, i === 0 && tag.title ? 'název skladby' : 'vrstva skladby', tag.align),
    ];
  });
}

export function drawCompositionTag(
  tag: CompositionTag,
  l: TagLayout,
  look: CompositionTagLook,
  scale: number,
): Primitive[] {
  const k = metrics(look, scale);
  const p = painter(tag.id, look);
  const h = head(l, k);
  // Odkazová čára od konstrukce ke konci a dál svisle nahoru přes řádky ke kolečku.
  const out = p.line([...l.path, vec(l.end.x, h.top)], 'odkazová čára');
  if (h.center) {
    out.push(...p.line(circle(h.center, k.r, 0, 2 * Math.PI), 'kolečko popisu', true));
    out.push(...p.text(h.center, l.mark as string, 'číslo konstrukce'));
  }
  return [...out, ...drawRows(tag, l, k, p)];
}

/** Vzhled popisu, který je v řezu vidět; null = nekreslí se. Jedna odpověď pro kresbu i zásah myší. */
export function shownTagLook(model: Model, s: Section, tag: CompositionTag): CompositionTagLook | null {
  if (tag.sectionId !== s.id || !viewShows(model, s, tag.id)) return null;
  if (!refShown(model, s, tag.elementId)) return null;
  if (!annotationState(model.display, s, { kind: 'compositionTag' }, tag.annotationLayerId).visible)
    return null;
  const look = compositionTagLook(model, s, tag);
  return look.visible && (look.line || look.text) ? look : null;
}

/** Popisy skladby v řezu (skupina anotací, funkce grafiky kategorie popisů). */
export function drawCompositionTags(model: Model, s: Section, log?: SkipLog): Primitive[] {
  return Object.values(model.compositionTags ?? {}).flatMap(
    each(log, 'compositionTag', (tag) => {
      const look = shownTagLook(model, s, tag);
      const l = look && tagLayout(model, s, tag);
      return l ? drawCompositionTag(tag, l, look, s.scale) : [];
    }),
  );
}
