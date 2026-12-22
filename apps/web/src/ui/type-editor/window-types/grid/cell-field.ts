// Velikost dílu jako pole i jako kóta v náhledu: stejné číslo (krajní díl od okraje otvoru, vnitřní osa k ose), stejný
// příkaz windowType.setSplit s jedním dílem. Jméno pole nese cestu k dělení a pořadí dílu.
import type { GridPath, WindowType } from '@bim-light/core';
import { cellKey } from '../../../window-picture/elev-dims.ts';
import { picParts, shownEdges } from '../../../window-picture/parts.ts';

export interface CellField {
  /** Jméno pole (testid) a klíč kóty. */
  readonly id: string;
  readonly key: string;
  readonly path: GridPath;
  readonly index: number;
  /** Kolik díl měří na kótě. */
  readonly shown: number;
  /** Zadaná velikost, nebo „zbytek“. */
  readonly free: boolean;
  /** Parametry příkazu pro hodnotu `v` na kótě (null = zbytek). */
  readonly params: (v: number | null) => object;
}

/** Díly dělení na cestě `path`. */
export function cellFields(t: WindowType, path: GridPath): CellField[] {
  const s = picParts(t).splits.find((x) => x.path.join() === path.join());
  if (!s) return [];
  const at = shownEdges(t, s);
  return s.sizes.map((size, index) => {
    const key = cellKey(path, index);
    const shown = Math.abs((at[index + 1] ?? 0) - (at[index] ?? 0));
    const own = (s.bounds[index + 1] ?? 0) - (s.bounds[index] ?? 0);
    return {
      id: `tf-${key}`,
      key,
      path,
      index,
      shown,
      free: size === null,
      params: (v) => ({ path, part: { index, size: v === null ? null : v - (shown - own) } }),
    };
  });
}

const NAME = /cell-([\d-]*):(\d+)/;

/** Díl podle klíče kóty („cols cell-0:1“) nebo jména pole. */
export function cellOf(t: WindowType, name: string): CellField | null {
  const m = NAME.exec(name);
  if (!m) return null;
  const path = (m[1] ?? '').split('-').filter(Boolean).map(Number);
  return cellFields(t, path)[Number(m[2])] ?? null;
}
