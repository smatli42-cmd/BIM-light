// Výchozí vnitřní obložení střešního okna (Rozhodl Code 49): sádrokarton 12,5 mm (materiál z knihovny).
import type { RoofWindowLining } from '../window/types.ts';

/**
 * Odstup skladby střechy od vnějšího líce obložení (mm): plochy nesmí ležet v jedné rovině, jinak se ve 3D
 * střídají v pruzích (připomínka uživatele 2026-12-12).
 */
export const LINING_GAP = 1;

export const DEFAULT_LINING: RoofWindowLining = { materialId: null, thickness: 12.5 };
