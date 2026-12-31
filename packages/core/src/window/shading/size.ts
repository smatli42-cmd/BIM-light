// Výška svazku a kastlíku (návrh venkovních žaluzií, příklady 1 a 4). Tabulka udává svazek podle výšky žaluzie
// i se svazkem, okno ale dává jen světlou výšku pod kastlíkem – hledá se nejmenší řádek, do kterého se vejde obojí.
import { BLINDS, BLIND_DEPTH, isBlind, RESERVE, ROLLER_BOXES, SCREEN_BOX, type StackRow } from './library.ts';
import type { ShadingKind } from './types.ts';

export interface StackSize {
  /** Výška svazku žaluzie; u rolety a screenu výška celé schránky (mm). */
  readonly stack: number;
  /** Okno je vyšší než poslední řádek tabulky. */
  readonly over: boolean;
}

/** `within` = výška `clear` už svazek zahrnuje (přiznaný kastlík pod nadpražím). */
function lookup(table: readonly StackRow[], clear: number, within: boolean): StackSize {
  const row = table.find(([height, stack]) => clear + (within ? 0 : stack) <= height + 1e-6);
  const last = table[table.length - 1];
  return row ? { stack: row[1], over: false } : { stack: last?.[1] ?? 0, over: true };
}

export function stackSize(kind: ShadingKind, clear: number, within = false): StackSize {
  if (isBlind(kind)) return lookup(BLINDS[kind].stacks, clear, within);
  return kind === 'roller' ? lookup(ROLLER_BOXES, clear, within) : { stack: SCREEN_BOX, over: false };
}

/** Výška kastlíku nahoru na 10 mm: svazek + rezerva + horní deska; schránka rolety a screenu bez rezervy. */
export const boxHeight = (kind: ShadingKind, stack: number, topBoard: number): number =>
  Math.ceil((stack + (isBlind(kind) ? RESERVE : 0) + topBoard - 1e-6) / 10) * 10;

/** Vnitřní hloubka kastlíku podle druhu; schránka rolety je čtvercová. */
export const innerDepth = (kind: ShadingKind, stack: number): number => (isBlind(kind) ? BLIND_DEPTH : stack);
