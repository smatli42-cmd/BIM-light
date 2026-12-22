// Osazení typu po dosazení výchozích hodnot šablony (item/seating/types.ts). Uložená hodnota, kterou šablona už
// nedovoluje nebo která přesáhne míry kusu, se srovná na povolenou – kus se nikdy nepoloží mimo desku potichu.
import type { ItemTemplate } from '../templates/spec.ts';
import type { ItemParams, ItemType } from '../types.ts';
import { drawnFace } from './drawn.ts';
import { bodyRange } from './layers.ts';
import type { ResolvedSeating, Seating, SeatingSpec } from './types.ts';

/** Nejmenší část zapuštěného kusu pod lícem (mm). */
export const MIN_SUNK = 5;

/** Největší výška okraje nad deskou pro tyto míry kusu. */
export function maxAbove(t: ItemTemplate, p: ItemParams): number {
  const own = t.seating?.maxAbove?.(p);
  if (own !== undefined) return Math.max(0, own);
  const s = t.build(p);
  const rim = t.seating?.rim?.(p) ?? s.height;
  return Math.max(0, Math.round(rim - MIN_SUNK));
}

/** Výchozí výška okraje nad deskou: ze šablony; šablona nakreslená zapuštěná ji má v kresbě, jinak do roviny. */
export function defaultAbove(t: ItemTemplate, p: ItemParams): number {
  const own = t.seating?.above?.(p);
  if (own !== undefined || t.seating?.kinds[0] !== 'recessed') return Math.max(0, own ?? 0);
  const s = t.build(p);
  const rim = t.seating.rim?.(p) ?? bodyRange(s.boxes).hi;
  return s.cuts?.length ? Math.min(maxAbove(t, p), Math.max(0, rim - drawnFace(s))) : 0;
}

/** Zapuštěné bez nastavitelné výšky (krytka průchodky v líci desky): míra se v rozhraní neukáže. */
export const aboveFixed = (t: ItemTemplate, p: ItemParams): boolean =>
  !t.seating?.kinds.includes('recessed') || maxAbove(t, p) <= 0;

export function resolveSeating(
  t: ItemTemplate,
  stored: Seating | undefined,
  p: ItemParams,
): ResolvedSeating | null {
  const spec: SeatingSpec | undefined = t.seating;
  const first = spec?.kinds[0];
  if (!spec || !first) return null;
  const kind = stored && spec.kinds.includes(stored.kind) ? stored.kind : first;
  if (kind !== 'recessed') return { kind };
  const above = stored?.kind === kind ? stored.above : undefined;
  return { kind, above: Math.min(above ?? defaultAbove(t, p), maxAbove(t, p)) };
}

/** Osazení typu; null = šablona osazení nemá (nejde zapustit). */
export const seatingOf = (t: ItemTemplate, type: Pick<ItemType, 'seating'>, p: ItemParams) =>
  resolveSeating(t, type.seating, p);
