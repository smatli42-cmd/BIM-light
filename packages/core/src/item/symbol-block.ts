// Blok Editoru 2D účelu Značka typu předmětu (návrh Značky 2D kap. 13, Z3 = ED7 pro předměty): pracovní kresba
// půdorysné značky jednoho typu a podrobnosti; vlastníka nese blok, data drží typ (`planSymbols`).
import type { Block2D, BlockItemSymbol } from '../block/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

const same = (a: BlockItemSymbol | undefined, b: BlockItemSymbol) =>
  !!a && a.typeId === b.typeId && a.detail === b.detail;

/** Blok kresby značky typu a podrobnosti; undefined = zatím není. */
export const symbolBlockOf = (m: Model, k: BlockItemSymbol): Block2D | undefined =>
  Object.values(m.blocks ?? {}).find((b) => b.purpose === 'itemSymbol' && same(b.itemSymbol, k));

/** Vlastník bloku značky (Hotovo v okně); null = blok není značka typu. */
export function symbolBlockOwner(m: Model, blockId: Id): BlockItemSymbol | null {
  const b = m.blocks?.[blockId];
  return b?.purpose === 'itemSymbol' && b.itemSymbol && m.itemTypes?.[b.itemSymbol.typeId]
    ? b.itemSymbol
    : null;
}
