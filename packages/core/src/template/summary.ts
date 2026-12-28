// Souhrn obsahu šablony (náhled v Soubor › Nový, dotaz template.inspect): styly v pořadí přepínače, podlaží
// odspodu, počet uložených pohledů, typů, materiálů a prvků.
import { isLibraryBlock } from '../block/types.ts';
import { definitionDrafts } from '../drafting/definition-draft.ts';
import type { Model } from '../model/types.ts';
import { DEFINITION_PARTS } from '../rules/parts.ts';
import { TEMPLATE_ELEMENT_PARTS } from './strip.ts';
import type { TemplateSummary } from './types.ts';

const TYPE_PARTS = DEFINITION_PARTS.filter((p) => p.endsWith('Types'));

const ELEMENTS = TEMPLATE_ELEMENT_PARTS.filter((p) => p !== 'sheets');

const count = (m: Model, parts: readonly string[]) =>
  parts.reduce((n, p) => n + Object.keys((m as unknown as Record<string, object>)[p] ?? {}).length, 0);

export function summarizeTemplate(m: Model): TemplateSummary {
  const styles = Object.values(m.display.styles)
    .filter((s) => !s.hidden)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((s) => s.name);
  const storeys = Object.values(m.storeys)
    .sort((a, b) => a.elevation - b.elevation)
    .map((s) => s.name);
  return {
    styles,
    storeys,
    views: Object.values(m.views).filter((v) => v.saved).length,
    types: count(m, TYPE_PARTS),
    materials: Object.keys(m.materials).length,
    symbols: Object.values(m.blocks).filter(isLibraryBlock).length,
    titleBlocks: Object.keys(m.titleBlocks).length,
    sheets: Object.keys(m.sheets).length,
    // Kresba značek a razítek není prvek (RD-5), výkresy mají svůj řádek.
    elements: count(m, ELEMENTS) - Object.keys(definitionDrafts(m)).length,
  };
}
