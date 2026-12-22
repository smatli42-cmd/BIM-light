// Dotazy ručního editoru šablon (PS6) – AI jimi vidí totéž co uživatel v okně: tabulku zkoušky rozsahů s nálezy
// a návrhem meze a volby nabídky Umístit se vzorci, které zapíšou. Nic neukládají.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { PART_AXES } from '../item-template/custom-types.ts';
import { flexMatrix } from '../item-template/edit/flex-matrix.ts';
import { placementsOf } from '../item-template/edit/place.ts';
import type { Axis } from '../item-template/edit/size-expr.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const templateIn = (m: Model, id: string) =>
  m.itemTemplates[id] ?? fail('not-found', `Šablona předmětu ${id} neexistuje`);

export const itemTemplateFlexMatrix = defineQuery<{ id: string }, unknown>({
  name: 'itemTemplate.flexMatrix',
  label: 'Zkouška rozsahů šablony – tabulka a nálezy',
  description:
    'Zkouška rozsahů uložené šablony jako tabulka: rows (míra × nejmenší / výchozí / největší, ok), tried (počet ' +
    'případů) a findings { title, message, params, gap (kolik mm zbývá a má být), fix { key, field min|max, value } ' +
    '} – fix zapíše itemTemplate.setParam. Zavolej po jemných úpravách šablony.',
  group: 'Nábytek',
  params: S.object({ id: S.id }, ['id']),
  run: (m, p) => {
    const r = flexMatrix(templateIn(m, p.id), m.profiles);
    const findings = r.findings.map(({ gap, ...f }) => ({
      ...f,
      ...(gap && {
        gap: {
          axis: gap.axis,
          actual: gap.actual,
          required: gap.required,
          parts: [gap.low.part, gap.high.part],
        },
      }),
    }));
    return { ...r, findings };
  },
});

export const itemTemplatePlacements = defineQuery<{ id: string; partId: string; axis: Axis }, unknown>({
  name: 'itemTemplate.placements',
  label: 'Možnosti umístění dílu šablony',
  description:
    'Volby umístění dílu vlastní šablony v ose x / y / z a vzorce, které by zapsaly (patch); others = volby ' +
    'k jiným dílům, current = díl je tak umístěný. Vybranou volbu zapíše itemTemplate.placePart.',
  group: 'Nábytek',
  params: S.object({ id: S.id, partId: { type: 'string' }, axis: S.enumOf(PART_AXES, 'osa') }, [
    'id',
    'partId',
    'axis',
  ]),
  run: (m, p) => placementsOf(templateIn(m, p.id), p.partId, p.axis),
});
