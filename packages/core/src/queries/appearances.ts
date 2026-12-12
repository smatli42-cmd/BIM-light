// Dotaz na knihovnu povrchů (navrh-povrchove-srafy 4.6, 8): AI z něj vybere povrch pro materiál nebo přetření.
import { searchAppearances } from '../appearance/search.ts';
import { categoryLabel } from '../appearance/types.ts';
import { appearanceUsages } from '../commands/appearance/appearance.ts';
import { S } from '../commands/schema.ts';
import { appearanceHatch } from '../appearance/pattern.ts';
import { defineQuery } from './types.ts';

export const appearanceList = defineQuery<{ q?: string; category?: string }, unknown>({
  name: 'appearance.list',
  label: 'Knihovna povrchů',
  description:
    'Vrátí povrchy (projektu a knihovny): id, název, kategorie (klíč a popis stromu: Dřevo – fasády, ' +
    'Dlažby, Střešní krytiny…), barva a odkaz RAL / NCS, povrchová šrafa (hatchId, module = platný dílec: ' +
    'šířka, výška, spára, vazba – i s vlastním formátem povrchu; format = vlastní formát, scale = měřítko ' +
    'čárové šrafy), natočení, odkaz na texturu CC0, inProject a použití (materiály, typy úprav, plochy). ' +
    'q = hledání slov v názvu a kategorii (bez diakritiky, všechna slova), category = jen jedna kategorie.',
  group: 'Povrchy',
  params: S.object({ q: { type: 'string' }, category: { type: 'string' } }, []),
  run(m, p) {
    const usage = appearanceUsages(m);
    return searchAppearances(m.display, p.q, p.category).map((a) => ({
      id: a.id,
      name: a.name,
      category: a.category,
      categoryLabel: categoryLabel(a.category),
      color: a.color,
      colorRef: a.colorRef ?? null,
      hatchId: a.hatchId,
      module: appearanceHatch(m.display, a)?.module ?? null,
      format: a.format ?? null,
      scale: a.scale ?? null,
      angle: a.angle,
      texture: a.texture?.url ?? null,
      inProject: !!m.display.appearances?.[a.id],
      usage: usage.get(a.id) ?? { materials: 0, types: 0, faces: 0 },
    }));
  },
});

export const APPEARANCE_QUERIES = [appearanceList] as const;
