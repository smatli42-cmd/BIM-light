// Knihovna značek 2D (návrh Značky 2D kap. 7, maketa docs/maketa-znacky-2d.md, Z2): oddíly Výkresové /
// Modelové s kategoriemi a počty, značky s velikostí a zdrojem a náhled kresby značky pro dlaždici menu.
// Zdroj je zatím jen „Projekt“ (vestavěná sada a sada kanceláře přibudou později).
import { draftLineOf } from '../drafting/layer-line.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { BlockUnits } from '../block/types.ts';
import { symbolBounds, drawSymbol } from './draw.ts';
import type { SymbolInstance } from './types.ts';

export type SymbolSource = 'builtin' | 'project' | 'office';

export interface SymbolLibraryItem {
  readonly id: Id;
  readonly name: string;
  readonly kind: BlockUnits;
  readonly category: Id | null;
  /** Šířka a výška kresby v mm (výkresová = mm papíru, modelová = skutečná velikost). */
  readonly width: number;
  readonly height: number;
  readonly source: SymbolSource;
  readonly uses: number;
}

export interface SymbolLibraryCategory {
  readonly id: Id;
  readonly name: string;
  readonly order: number;
  readonly count: number;
}

export interface SymbolLibrarySection {
  readonly kind: BlockUnits;
  readonly count: number;
  readonly categories: readonly SymbolLibraryCategory[];
}

export interface SymbolLibrary {
  /** Výkresové první, pak Modelové (maketa A). */
  readonly sections: readonly SymbolLibrarySection[];
  readonly symbols: readonly SymbolLibraryItem[];
}

/** Zkušební kus v počátku (měřítko 1, bez natočení) – obálka a náhled značky. */
const probe = (blockId: Id): SymbolInstance => ({
  id: `preview-${blockId}`,
  blockId,
  owner: { kind: 'sheet', sheetId: '' },
  at: { x: 0, y: 0 },
  angleDeg: 0,
  mirrorH: false,
  mirrorV: false,
  scale: 1,
  annotationLayerId: '',
});

const round = (v: number) => Math.round(v);

/** Seznam knihovny; `query` filtruje podle názvu (bez ohledu na velikost písmen). */
export function symbolLibrary(m: Model, query = ''): SymbolLibrary {
  const q = query.trim().toLowerCase();
  const symbols: SymbolLibraryItem[] = Object.values(m.blocks ?? {})
    .filter((b) => b.purpose === 'symbol' && (!q || b.name.toLowerCase().includes(q)))
    .map((b) => {
      const box = symbolBounds(m, probe(b.id), 1);
      return {
        id: b.id,
        name: b.name,
        kind: b.units,
        category: b.category ?? null,
        width: box ? round(box.max.x - box.min.x) : 0,
        height: box ? round(box.max.y - box.min.y) : 0,
        source: 'project' as const,
        uses: Object.values(m.symbols ?? {}).filter((s) => s.blockId === b.id).length,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const cats = Object.values(m.symbolCategories ?? {});
  const sections = (['paper', 'model'] as const).map((kind) => ({
    kind,
    count: symbols.filter((s) => s.kind === kind).length,
    categories: cats
      .filter((c) => c.kind === kind)
      .sort((a, b) => a.order - b.order)
      .map((c) => ({
        id: c.id,
        name: c.name,
        order: c.order,
        count: symbols.filter((s) => s.category === c.id).length,
      })),
  }));
  return { sections, symbols };
}

export interface SymbolPreview {
  readonly primitives: readonly Primitive[];
  readonly box: { min: { x: number; y: number }; max: { x: number; y: number } } | null;
}

/** Náhled kresby značky (mm bloku, čáry s perem, typem a barvou z kresby; bez barvy černá). */
export function symbolPreview(m: Model, blockId: Id): SymbolPreview {
  const s = probe(blockId);
  const effect = (d: Parameters<typeof draftLineOf>[1]): ResolvedEffect =>
    ({
      ...m.display.baseGraphics,
      visible: true,
      lineColor: '#000000',
      ...draftLineOf(m, d),
    }) as ResolvedEffect;
  return { primitives: drawSymbol(m, s, 1, effect, 1), box: symbolBounds(m, s, 1) };
}
