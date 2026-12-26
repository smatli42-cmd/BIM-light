// Dotaz vložených značek 2D (návrh Značky 2D, kap. 12): kde jsou, natočení a obálka v souřadnicích vlastníka.
import { S } from '../commands/schema.ts';
import { viewScale } from '../drafting/text.ts';
import type { Model } from '../model/types.ts';
import { symbolBounds } from '../symbol/draw.ts';
import { symbolLibrary } from '../symbol/library.ts';
import type { SymbolInstance } from '../symbol/types.ts';
import { defineQuery } from './types.ts';

/** Měřítko obálky: první půdorys podlaží, řez sám, list 1. */
function ownerScale(m: Model, s: SymbolInstance): number {
  const o = s.owner;
  if (o.kind === 'section') return viewScale(m.sections[o.sectionId] ?? {});
  if (o.kind === 'storey')
    return viewScale(Object.values(m.views).find((v) => v.storeyId === o.storeyId) ?? {});
  return 1;
}

export const symbolList = defineQuery<{ storeyId?: string; sectionId?: string; sheetId?: string }, unknown>({
  name: 'symbol.list',
  label: 'Značky 2D',
  description:
    'Vrátí vložené značky 2D: id, blockId, název a kategorii značky, vlastníka (storeyId / sectionId / sheetId), ' +
    'bod vložení, natočení, zrcadlení, poměr, skupinu anotací, masku, zámek, pořadí proti nábytku (planOrder, planHeight; chybí = vždy navrchu) a obálku v souřadnicích vlastníka ' +
    '(u výkresové značky v půdorysu podle měřítka prvního půdorysu). Filtr storeyId / sectionId / sheetId. ' +
    'Zápis: symbol.place / update / replace / explode / copyTo, mazání selection.delete › symbolIds.',
  group: 'Anotace',
  params: S.object({ storeyId: S.id, sectionId: S.id, sheetId: S.id }, []),
  run: (m, p) => ({
    symbols: Object.values(m.symbols ?? {})
      .filter((s) => {
        const o = s.owner as { storeyId?: string; sectionId?: string; sheetId?: string };
        return (
          (!p.storeyId || o.storeyId === p.storeyId) &&
          (!p.sectionId || o.sectionId === p.sectionId) &&
          (!p.sheetId || o.sheetId === p.sheetId)
        );
      })
      .map((s) => {
        const b = m.blocks[s.blockId];
        return {
          ...s,
          name: b?.name ?? null,
          category: b?.category ?? null,
          bounds: symbolBounds(m, s, ownerScale(m, s)),
        };
      }),
  }),
});

export const symbolLibraryList = defineQuery<{ query?: string }, unknown>({
  name: 'symbolLibrary.list',
  label: 'Knihovna značek 2D',
  description:
    'Vrátí menu značek 2D (okno Knihovna › Značky 2D): oddíly paper (Výkresové) a model (Modelové) s kategoriemi ' +
    'a počty a značky s id, názvem, druhem, kategorií, šířkou a výškou v mm, zdrojem a počtem vložení. Filtr query ' +
    '= část názvu. Vložení symbol.place, kategorie symbolCategory.create / update / delete, přesun block.update › ' +
    'category, kopie block.duplicate, smazání block.delete.',
  group: 'Anotace',
  params: S.object({ query: { type: 'string', description: 'Část názvu značky' } }, []),
  run: (m, p) => symbolLibrary(m, p.query ?? ''),
});
