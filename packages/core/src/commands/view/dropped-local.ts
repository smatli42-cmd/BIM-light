// Přepnutí stylu ruší místní úpravy zobrazení (nález z praxe 2026-12-30): program řekne, které to byly, ať nezmizí
// potichu. Zapamatovat je u stylu by znamenalo nové pole ve formátu dat (návrh v docs/STAV-rezy.md).
import type { Model } from '../../model/types.ts';
import { viewDiff } from '../../view/diff.ts';
import type { GraphicView } from '../../view/types.ts';

/** Kolik úprav se vyjmenuje. */
const SHOWN = 3;

export function droppedLocalNotes(m: Model, v: GraphicView): string[] {
  // Filtr rekonstrukce při přepnutí stylu zůstává.
  const gone = viewDiff(m.display, v).filter((e) => e.part !== 'phase');
  if (!gone.length) return [];
  const names = gone.slice(0, SHOWN).map((e) => e.label);
  const more = gone.length > SHOWN ? ` a další (${gone.length - SHOWN})` : '';
  return [
    `${v.name}: přepnutí stylu zrušilo místní úpravy zobrazení (${names.join(', ')}${more}). Mají-li zůstat, ulož je ` +
      'před přepnutím do stylu.',
  ];
}
