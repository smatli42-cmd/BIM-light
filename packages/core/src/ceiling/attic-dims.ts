// Míry podkroví v řezu (P10, maketa stav Podkroví): výška kolínka a poloha zlomů přes šířku místnosti. Nekreslí se ručně,
// počítají se s podhledem jako jeho výška v rámečku; vzhled mají jako ostatní kóty řezu.
import { dimensionLookIn } from '../dimension/look.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { formatDimension } from '../dimension/format.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { drawSectionDim } from '../section-dim/draw.ts';
import { annotationFacts } from '../section/facts.ts';
import type { Section } from '../section/types.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import type { CeilingSolved } from './solve.ts';

/** Kótovací čára na papíře: řetěz nad podlahou, kolínko od stěny (mm). */
const [ABOVE, ASIDE] = [6, 8];
/** Kratší úsek se nekótuje (mm). */
const LEAST = 60;

/**
 * Jak daleko od stěny stojí kóta kolínka, aby její čára nevedla přes číslo prvního úseku řetězu `width`. V malém
 * měřítku jde kóta blíž ke stěně a číslo vedle ní; nevejde-li se ani tak, kolínko se nekótuje (null, je v panelu).
 */
function kneePlace(width: number, set: DimensionSettings, scale: number) {
  const half = (textWidth(formatDimension(width, set), set.textHeight) * scale) / 2;
  const gap = set.textGap * scale;
  if (width / 2 - half - gap >= ASIDE * scale) return { aside: ASIDE * scale };
  const aside = (set.textHeight + 2 * set.textGap) * scale;
  return width - aside < 2 * half ? null : { aside };
}

/**
 * Posun čísla úseku [a, b], aby leželo mezi `lo` a `hi` (šikminy, kóta kolínka); užší místo ho pošle pod kótovací čáru.
 */
function numberPlace([a, b]: readonly [number, number], lo: number, hi: number, half: number, down: number) {
  const mid = (a + b) / 2;
  if (mid - half >= lo && mid + half <= hi && 2 * half <= b - a) return {};
  const [from, to] = [Math.max(a, lo), Math.min(b, hi)];
  return to - from >= 2 * half ? { textShift: (from + to) / 2 - mid } : { textLift: -down };
}

/** `room` = kraje místnosti v řezu, `folds` = zlomy (poloha, výška), `clear` = volná šířka pod šikminami ve výšce. */
export function atticDims(
  m: Model,
  s: Section,
  c: CeilingSolved,
  room: readonly [number, number],
  folds: readonly Vec2[],
  clear: (y: number) => readonly [number, number],
): Primitive[] {
  const elementId = c.ceiling.id;
  const look = dimensionLookIn(m.display, s, annotationFacts(elementId, 'dimension', { kind: 'sectionDim' }));
  if (!look.visible) return [];
  const [u0, u1] = room;
  const dim = (orientation: 'vertical' | 'horizontal', a: Vec2, b: Vec2, number: object = {}): Primitive[] =>
    drawSectionDim({ id: elementId, orientation, ...number }, [a, b], look, s.scale).map((p) => ({
      ...p,
      source: { elementId, role: 'míry podkroví' },
    }));
  const atWall = (u: number) => Math.abs(u - u0) < LEAST || Math.abs(u - u1) < LEAST;
  const y = c.floor + ABOVE * s.scale;
  const us = [u0, ...folds.map((p) => p.x).filter((u) => !atWall(u) && u > u0 && u < u1), u1].sort(
    (a, b) => a - b,
  );
  const knee = folds.find((p) => Math.abs(p.x - u0) < LEAST && p.y - c.floor > LEAST);
  const place = knee ? kneePlace(us[1] === undefined ? 0 : us[1] - u0, look.set, s.scale) : null;
  const [gap, tall] = [look.set.textGap * s.scale, (look.set.textGap + look.set.textHeight) * s.scale];
  const [lo, hi] = clear(y + tall);
  const chain = us.flatMap((u, i) => {
    const next = us[i + 1];
    if (next === undefined || next - u < LEAST) return [];
    const half = (textWidth(formatDimension(next - u, look.set), look.set.textHeight) * s.scale) / 2;
    const at = numberPlace([u, next], i ? lo : Math.max(lo, u0 + (place?.aside ?? 0)), hi, half, tall + gap);
    return dim('horizontal', { x: u, y }, { x: next, y }, at);
  });
  if (!knee || !place) return chain;
  const x = u0 + place.aside;
  return [...chain, ...dim('vertical', { x, y: c.floor }, { x, y: knee.y })];
}
