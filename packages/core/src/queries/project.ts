// Dotaz: přehled projektu pro AI – podlaží, typy stěn, pohledy, styly, počty prvků a informace o projektu
// (pole po skupinách, výkresy V1); dotaz project.infoStandard vrátí kancelářský standard k uložení.
import { orderedStyles } from '../style/sets.ts';
import { S } from '../commands/schema.ts';
import { bandAt, bandThickness, DEFAULT_CUT_HEIGHT } from '../wall/layers.ts';
import { storeysOf } from '../model/storeys.ts';
import { CROSS_RULES, ELEMENT_KINDS, itemsOfKind, type ElementKind } from '../rules/index.ts';
import { infoGroups } from '../project-info/info.ts';
import { infoStandardFile } from '../project-info/standard.ts';
import { defineQuery } from './types.ts';

/** Klíč počtu: část modelu (openings, rooms…, jako project.summary); prvky společné části podle druhu (walls, slabs…). */
const countKey = (k: ElementKind) => (CROSS_RULES[k].part === 'elements' ? `${k}s` : CROSS_RULES[k].part);

export const projectInfo = defineQuery<Record<string, never>, unknown>({
  name: 'project.info',
  label: 'Přehled projektu',
  description:
    'Vrátí přehled projektu: název, podlaží odspodu (id, název, úroveň nad ±0 a konstrukční výška v mm), typy stěn ' +
    '(id, název, tloušťka v mm), pohledy (id, název, podlaží, styl, měřítko), styly zobrazení a počty ' +
    'prvků všech druhů (counts: walls, slabs, roofs, beams, openings, rooms, items…) a informace o projektu (info: ' +
    'skupiny polí s klíčem, popiskem, druhem a hodnotou – zápis project.setInfo). Začni tímto dotazem, abys znal id pro další příkazy.',
  group: 'Projekt',
  params: S.object({}, []),
  run(m) {
    return {
      name: m.project.name,
      schemaVersion: m.schemaVersion,
      storeys: Object.values(m.buildings)
        .flatMap((b) => storeysOf(m, b.id))
        .map((s) => ({
          id: s.id,
          name: s.name,
          elevation: s.elevation,
          height: s.height,
        })),
      wallTypes: Object.values(m.wallTypes).map((t) => ({
        id: t.id,
        name: t.name,
        thickness: bandThickness(bandAt(t, DEFAULT_CUT_HEIGHT)),
      })),
      views: Object.values(m.views).map((v) => ({
        id: v.id,
        name: v.name,
        storeyId: v.storeyId,
        styleId: v.styleId,
        scale: v.scale,
        saved: v.saved,
      })),
      styles: orderedStyles(m.display).map((s) => ({ id: s.id, name: s.name, detail: s.detail })),
      counts: Object.fromEntries(ELEMENT_KINDS.map((k) => [countKey(k), itemsOfKind(m, k).length])),
      info: infoGroups(m).map((g) => ({
        key: g.key,
        label: g.label,
        fields: g.fields.map(({ help: _help, ...f }) => f),
      })),
    };
  },
});

export const projectInfoStandard = defineQuery<Record<string, never>, unknown>({
  name: 'project.infoStandard',
  label: 'Standard informací o projektu',
  description:
    'Vrátí kancelářský standard informací o projektu (skupiny Zpracovatel, Projektanti, Vlastník dokumentu ' +
    'včetně vlastních polí) jako obsah souboru .biminfo.json; načte ho příkaz project.applyInfoStandard.',
  group: 'Projekt',
  params: S.object({}, []),
  run: (m) => infoStandardFile(m),
});
