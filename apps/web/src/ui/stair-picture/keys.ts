// Klíče měr a dílů schodiště: řádek skladby d1…dn (pořadí dílu), ostatní míry podle makety (schody.mjs).
import {
  isLandingOnly,
  type Model,
  type SampleFloors,
  type StairPart,
  type StairType,
} from '@bim-light/core';

export const partKey = (index: number): string => `d${index + 1}`;

/** Klíče dílu v obrázku; přesnější (řádek dílu) je poslední. */
export const pieceKey = (p: StairPart, index: number): string =>
  `${p.kind === 'body' && !isLandingOnly(p) ? 'body ' : ''}${partKey(index)}`;

/** Typ, ze kterého se obrázek kreslí, a skladba podlah u jeho nástupu a výstupu. */
export interface StairPicture {
  readonly m: Model;
  readonly t: StairType;
  readonly floors: SampleFloors;
}

/** Díl ramene daného druhu a jeho pořadí ve skladbě. */
export function firstPart<K extends StairPart['kind']>(
  parts: readonly StairPart[],
  kind: K,
): { readonly p: Extract<StairPart, { kind: K }>; readonly k: string } | null {
  const i = parts.findIndex((x) => x.kind === kind && !isLandingOnly(x));
  return i < 0 ? null : { p: parts[i] as Extract<StairPart, { kind: K }>, k: partKey(i) };
}
