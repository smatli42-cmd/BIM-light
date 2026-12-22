// Klávesy seznamu vrstev (docs/maketa-panel-hladin.md, část 4 – strom podle doporučení W3C). Platí jen s fokusem
// v seznamu; přehled kláves je v keys/key-table.ts (kontext Seznam vrstev). Číslice se poznají podle místa na
// klávesnici, aby 1, 2, 3 šly i na české klávesnici bez Shiftu.
import type { Id, LayerMode } from '@bim-light/core';
import { rowByLetter, type TreeRow } from './tree-rows.ts';

export type RowAction =
  | { readonly kind: 'focus'; readonly index: number; readonly extend: boolean }
  | { readonly kind: 'expand' | 'collapse'; readonly id: Id }
  | { readonly kind: 'mode'; readonly mode: LayerMode }
  | { readonly kind: 'toggle' | 'lock' | 'search' | 'escape' | 'none' };

export interface KeyLike {
  readonly key: string;
  readonly code: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
}

const DIGITS: Readonly<Record<string, LayerMode>> = { 1: 'normal', 2: 'halftone', 3: 'hidden' };
/** Klávesy, které by jinak smazaly výběr ve výkresu. */
const SWALLOW = new Set(['Delete', 'Backspace', 'Enter']);

const focus = (index: number, extend = false): RowAction => ({ kind: 'focus', index, extend });

function moveKey(k: KeyLike, rows: readonly TreeRow[], at: number): RowAction | null {
  const row = rows[at];
  const clamp = (i: number) => Math.max(0, Math.min(rows.length - 1, i));
  switch (k.key) {
    case 'ArrowUp':
      return focus(clamp(at - 1), k.shiftKey);
    case 'ArrowDown':
      return focus(clamp(at + 1), k.shiftKey);
    case 'Home':
      return focus(0);
    case 'End':
      return focus(rows.length - 1);
    case 'ArrowRight':
      if (!row?.hasKids) return { kind: 'none' };
      return row.expanded ? focus(clamp(at + 1)) : { kind: 'expand', id: row.layer.id };
    case 'ArrowLeft': {
      if (row?.expanded) return { kind: 'collapse', id: row.layer.id };
      const parent = rows.findIndex((r) => r.layer.id === row?.parentId);
      return parent < 0 ? { kind: 'none' } : focus(parent);
    }
  }
  return null;
}

/** Co klávesa udělá na řádku `at`; null = klávesa seznamu nepatří (jde dál do programu). */
export function rowKey(k: KeyLike, rows: readonly TreeRow[], at: number): RowAction | null {
  const ctrl = k.ctrlKey || k.metaKey;
  if (ctrl && !k.altKey && k.key.toLowerCase() === 'f') return { kind: 'search' };
  if (ctrl || k.altKey) return null;
  if (k.key === 'Escape') return { kind: 'escape' };
  const move = moveKey(k, rows, at);
  if (move) return move;
  const digit = DIGITS[/^(?:Digit|Numpad)([123])$/.exec(k.code)?.[1] ?? k.key];
  if (digit) return { kind: 'mode', mode: digit };
  if (k.key === ' ') return { kind: 'toggle' };
  if (k.key.toLowerCase() === 'z') return { kind: 'lock' };
  if (SWALLOW.has(k.key)) return { kind: 'none' };
  if (k.key.length !== 1) return null;
  const hit = rowByLetter(rows, at, k.key);
  return hit < 0 ? { kind: 'none' } : focus(hit);
}
