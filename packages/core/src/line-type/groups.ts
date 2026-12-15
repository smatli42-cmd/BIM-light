// Pořádek v typech čar pro výběr (ED2b, pokyn uživatele 2026-12-15 „pořádek v názvech čar“): dvě úrovně –
// základní typ ISO 128-20 (01 plná, 02 čárkovaná, 04 čerchovaná, 05 dvojčerchovaná, 07 tečkovaná) a pod ním
// jeho varianty (krátká, drobná, dlouhá, řídká…). Každý typ je právě v jedné skupině (hlídá test).
import { LINE_TYPE_LIBRARY, type LineType } from './library.ts';

export interface LineTypeGroup {
  /** Základní typ ISO 128-20. */
  readonly base: LineType;
  /** Varianty základního typu (odvozené nebo příbuzné typy ISO). */
  readonly variants: readonly LineType[];
}

const SOLID_GROUP: LineTypeGroup = { base: 'solid', variants: [] };

export const LINE_TYPE_GROUPS: readonly LineTypeGroup[] = [
  SOLID_GROUP,
  { base: 'dashed', variants: ['dashed-short', 'dashed-fine', 'dashed-long', 'dashed-spaced'] },
  { base: 'dash-dot', variants: ['dash-dot-short', 'long-short-dash'] },
  { base: 'dash-double-dot', variants: ['dash-double-dot-fine'] },
  { base: 'dotted', variants: [] },
];

/** Skupina typu čáry (základní typ, ke kterému patří). */
export function lineTypeGroupOf(t: LineType): LineTypeGroup {
  return LINE_TYPE_GROUPS.find((g) => g.base === t || g.variants.includes(t)) ?? SOLID_GROUP;
}

/**
 * Název varianty bez základního slova („čárkovaná krátká“ → „krátká“); u základního typu celý název.
 * Číslo ISO se připojí, když varianta je samostatný typ normy („řídká · ISO 03“).
 */
export function lineTypeShortName(t: LineType): string {
  const g = lineTypeGroupOf(t);
  const def = LINE_TYPE_LIBRARY[t];
  if (g.base === t) return def.name;
  const baseName = LINE_TYPE_LIBRARY[g.base].name;
  const rest = def.name.startsWith(baseName) ? def.name.slice(baseName.length).trim() : def.name;
  return /^\d+$/.test(def.iso) ? `${rest} · ISO ${def.iso}` : rest;
}
