// Dotaz: seznam podlaží pro AI a okno Nastavení podlaží (správa podlaží 2026-12-01, základy 12, 17).
// Úroveň vůči ±0,000, nadmořská výška v Bpv z georeference, číslo (1, 2… / −1, −2…), automatický název.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { storeyUse } from '../model/storey-use.ts';
import type { Id } from '../ids/index.ts';
import { isAutoStoreyName, isUnderground, storeyNumbers } from '../model/storey-names.ts';
import { storeysOf } from '../model/storeys.ts';
import type { Model } from '../model/types.ts';
import { sectionStoreyLevels } from '../section/storey-levels.ts';
import { workingViewOf } from '../view/working.ts';
import { defineQuery } from './types.ts';

export interface StoreyRow {
  readonly id: Id;
  readonly buildingId: Id;
  /** Pořadí v budově odspodu (0 = nejnižší). */
  readonly index: number;
  /** Číslo podlaží: nadzemní 1, 2…, podzemní −1, −2… */
  readonly number: number;
  readonly name: string;
  /** Název je automatický (1.NP / 1.PP) a po vložení nebo smazání se přečísluje. */
  readonly autoName: boolean;
  readonly underground: boolean;
  /** Úroveň nad ±0,000 (mm). */
  readonly elevation: number;
  /** Konstrukční výška = výška do dalšího podlaží (mm). */
  readonly height: number;
  /** Nadmořská výška úrovně v m Bpv (georeference ±0,000 + úroveň). */
  readonly elevationBpv: number;
  /** Prvky a kóty na podlaží (podlaží s nimi smazat nejde). */
  readonly elements: number;
  readonly dimensions: number;
  /** Pracovní okno podlaží (půdorys), null = zatím není. */
  readonly viewId: Id | null;
}

/** Řádky podlaží všech budov (nebo jedné), odspodu nahoru. */
export function storeyRows(m: Model, buildingId?: Id): StoreyRow[] {
  const bpv0 = m.project.georef.elevationBpv;
  return Object.values(m.buildings)
    .filter((b) => !buildingId || b.id === buildingId)
    .flatMap((b) => {
      const stack = storeysOf(m, b.id);
      const numbers = storeyNumbers(stack);
      return stack.map((s, index) => ({
        id: s.id,
        buildingId: b.id,
        index,
        number: numbers.get(s.id) ?? index + 1,
        name: s.name,
        autoName: isAutoStoreyName(s.name),
        underground: isUnderground(s),
        elevation: s.elevation,
        height: s.height,
        elevationBpv: Math.round((bpv0 + s.elevation / 1000) * 1000) / 1000,
        ...storeyUse(m, s.id),
        viewId: workingViewOf(m, s.id)?.id ?? null,
      }));
    });
}

export const storeyList = defineQuery<{ buildingId?: Id }, StoreyRow[]>({
  name: 'storey.list',
  label: 'Seznam podlaží',
  description:
    'Podlaží odspodu nahoru: id, pořadí index, číslo number (nadzemní 1, 2…, podzemní −1, −2…), název, ' +
    'autoName (automatický název 1.NP / 1.PP se po vložení nebo smazání přečísluje), underground, úroveň ' +
    'elevation nad ±0,000 a konstrukční výška height (mm), nadmořská výška elevationBpv (m Bpv), počet ' +
    'prvků a kót (podlaží s nimi smazat nejde) a viewId pracovního okna. Volitelně jen budova buildingId.',
  group: 'Projekt',
  params: S.object({ buildingId: S.id }, []),
  run: (m, p) => storeyRows(m, p.buildingId),
});

export const sectionStoreyLevelsQuery = defineQuery<{ sectionId: Id }, unknown>({
  name: 'section.storeyLevels',
  label: 'Úrovně podlaží v řezu',
  description:
    'Úrovně podlaží v řezu / pohledu sectionId – modré pomocné značky jen na obrazovce (do tisku nejdou): ' +
    'storeyId, name, z (úroveň nad ±0,000 v mm), value (text výšky), x0, x1 (konce čáry po výkrese v mm, na ' +
    'obou je šipka s názvem a výškou), custom (konec posunutý ručně). Úroveň mění storey.update, konce ' +
    'section.setStoreyLevelExtent. Prázdné, když je položka kresby section.levelLine vypnutá.',
  group: 'Projekt',
  params: S.object({ sectionId: S.id }, ['sectionId']),
  run: (m, p) =>
    m.sections[p.sectionId]
      ? sectionStoreyLevels(m, p.sectionId)
      : fail('not-found', `Řez ${p.sectionId} neexistuje`),
});
