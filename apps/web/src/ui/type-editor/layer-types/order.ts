// Pořadí vrstev ve výpisu proti datům: výpis jde zvenku / shora, data od vnitřní / spodní strany.
import type { WallLayer } from '@bim-light/core';

/**
 * Kam v datech patří vrstva `from` puštěná do mezery `slot` výpisu (0 = nad první řádek, count = pod poslední).
 * null = zůstane na místě.
 */
export function dropTarget(from: number, slot: number, count: number): number | null {
  const row = count - 1 - from;
  const to = slot > row ? slot - 1 : slot;
  return to === row ? null : count - 1 - to;
}

/**
 * Nová vrstva pod vybranou (bez výběru úplně nahoře / vně): stejný materiál, 10 mm, povrch. Uvnitř jádra je
 * také jádro – jádro musí být jedna souvislá skupina.
 */
export function newLayer(
  layers: readonly WallLayer[],
  selected: number | null,
): { index: number; layer: Pick<WallLayer, 'materialId' | 'thickness' | 'function'> } {
  const index = selected ?? layers.length;
  const near = layers[selected ?? layers.length - 1];
  const inCore = layers[index]?.function === 'core' && layers[index - 1]?.function === 'core';
  return {
    index,
    layer: { materialId: near?.materialId ?? '', thickness: 10, function: inCore ? 'core' : 'finish' },
  };
}
