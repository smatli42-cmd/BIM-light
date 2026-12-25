// Rohy situace: severka vpravo nahoře a uvedení zdroje vlevo dole (navrh-situace 6.4, 6.7). Na obrazovce je ukazuje okno.
import { COVER_ROLE, type Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { View } from '../view/types.ts';
import { siteNotes } from './credit.ts';
import { corners, type PlanBox } from './frame.ts';

/** Role, které okno programu ukazuje v rohu místo v kresbě. */
export const SITE_ROLE = {
  north: 'severka',
  credit: 'uvedení zdroje',
  /** Označení světlého podkladu pod uvedením zdroje (id prvku, role zůstává podklad). */
  creditPad: 'podklad zdroje',
  number: 'číslo parcely',
} as const;
/** Text zdroje (mm na papíře). */
const SMALL = 1.8;

/** Světlý podklad pod textem. */
export const pad = (box: PlanBox, color: string, id?: string): Primitive => ({
  kind: 'fill',
  polygon: corners(box),
  color,
  transparency: 15,
  source: { role: COVER_ROLE, ...(id && { elementId: id }) },
});

/** Severka (šipka k severu v kružnici a písmeno S), střed `c`, poloměr `r` mm situace, natočení `turn` rad. */
export function north(gx: ElementGraphics, c: Vec2, r: number, turn = 0): Primitive[] {
  const ink = gx.item('site.north')?.stroke;
  if (!ink) return [];
  const source = { role: SITE_ROLE.north };
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const at = (x: number, y: number) => vec(c.x + (x * cos - y * sin) * r, c.y + (x * sin + y * cos) * r);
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
    { kind: 'text', at: at(0, 1.45), text: 'S', heightMm: 3.5, angle: 0, bold: true, color: ink.color, source },
  ]; // prettier-ignore
}

/** Uvedení zdroje a upozornění na orientační sítě v levém dolním rohu výřezu; skrýt nejde, barvu bere z čísel. */
export function credit(m: Model, view: View, gx: ElementGraphics, frame: PlanBox): Primitive[] {
  // Odspodu zdroj, nad ním upozornění.
  const lines = siteNotes(m, view);
  if (!lines.length) return [];
  const k = view.scale;
  const color = gx.item('site.number')?.stroke.color ?? gx.effect.lineColor;
  const [x, y] = [frame.min.x + 2 * k, frame.min.y + 2.5 * k];
  const row = SMALL * 1.7 * k;
  const wide = Math.max(...lines.map((t) => textWidth(t, SMALL)));
  const top = y + (lines.length - 1) * row + 1.5 * k;
  const box = { min: vec(x - k, y - 1.5 * k), max: vec(x + (wide + 1) * k, top) };
  const paper = gx.item('site.numberPad')?.stroke.color;
  return [
    ...(paper ? [pad(box, paper, SITE_ROLE.creditPad)] : []),
    ...lines.map((text, i): Primitive => ({ kind: 'text', at: vec(x, y + i * row), text, heightMm: SMALL, angle: 0, align: 'left', color, source: { role: SITE_ROLE.credit } })),
  ]; // prettier-ignore
}
