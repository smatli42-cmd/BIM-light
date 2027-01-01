// Vrstvy ve výpisu a v náhledu: u stěny vně → uvnitř, u desky a střechy shora dolů. Data mají vrstvu 0 vždy na
// vnitřní / spodní straně, výpis je proto jen obrácený – data se nemění (Rozhodl Code, editor-typu-skladby.md).
import type { Model, WallLayer } from '@bim-light/core';

export interface LayerView {
  /** Pořadí v datech. */
  readonly index: number;
  /** Pořadí ve výpisu od 1. */
  readonly no: number;
  /** Klíč vrstvy v náhledu a v seznamu. */
  readonly k: string;
  readonly layer: WallLayer;
  readonly name: string;
  /** Tloušťka textem („12,5“, spádová vrstva „od 20“). */
  readonly text: string;
}

/** Číslo s desetinnou čárkou, nejvýš na 0,1 („12,5“). */
export const comma = (v: number, digits = 1): string =>
  String(Math.round(v * 10 ** digits) / 10 ** digits).replace('.', ',');

/** Klíč vrstvy podle pořadí v datech. */
export const keyOf = (index: number, count: number): string => `l${count - index}`;

export function layerViews(m: Model, layers: readonly WallLayer[], sloped = false): LayerView[] {
  const n = layers.length;
  return layers
    .map((layer, index) => ({
      index,
      no: n - index,
      k: keyOf(index, n),
      layer,
      name: m.materials[layer.materialId]?.name ?? '—',
      text: `${sloped && layer.variable ? 'od ' : ''}${comma(layer.thickness)}`,
    }))
    .reverse();
}

export const totalOf = (layers: readonly WallLayer[]): number => layers.reduce((s, l) => s + l.thickness, 0);

/** Kde má vrstva zvolenou čáru v řezu; `at` = hranice vrstev ve výpisu (px). */
export const lineStops = (ls: readonly LayerView[], at: readonly number[]): number[] =>
  ls.flatMap((l, i) => (l.layer.line ? [at[l.layer.line === 'outer' ? i : i + 1] ?? 0] : []));

/** Hranice vrstev ve výpisu od nuly (mm). */
export const boundsOf = (ls: readonly LayerView[]): number[] =>
  ls.reduce<number[]>((s, l) => [...s, (s.at(-1) ?? 0) + l.layer.thickness], [0]);
