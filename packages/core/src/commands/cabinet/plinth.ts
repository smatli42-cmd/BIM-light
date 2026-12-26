// Soklová lišta skříně na nožkách (navrh-nozky 3.6): zapuštění za líc čel, tloušťka a klipy. Zkratka za
// cabinet.setCorpus › legs, aby AI a panel nemusely znát celé nastavení nožek.
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetSetCorpus } from './edit.ts';
import { corpusOf, GROUP, LEG_FIELDS, type LegsInput } from './shared.ts';

export const cabinetSetPlinth = defineCommand<
  { cabinetId: Id } & Pick<LegsInput, 'setback' | 'thickness' | 'clips'>
>({
  name: 'cabinet.setPlinth',
  label: 'Soklová lišta skříně',
  description:
    'Soklová lišta skříně: setback = líc soklu za lícem čel (sokl na nožkách i ustoupený), thickness = ' +
    'tloušťka lišty a clips = počet klipů jen na nožkách (plinthStyle legs). Druh a výšku soklu mění cabinet.setCorpus, celou sestavu ' +
    'assembly.setPlinthStyle, zapuštění společného soklu assembly.updateSharedPart › overhang.',
  group: GROUP,
  examples: [{ cabinetId: 'CABINET_1', setback: 60 }],
  params: S.object(
    {
      cabinetId: S.id,
      setback: LEG_FIELDS.setback,
      thickness: LEG_FIELDS.thickness,
      clips: LEG_FIELDS.clips,
    },
    ['cabinetId'],
  ),
  run(model, { cabinetId, ...legs }, ctx) {
    const c = corpusOf(model, cabinetId);
    if (!c.corpus?.plinth || c.corpus.plinthStyle === 'flush')
      fail(
        'invalid',
        `${c.name} nemá ustoupený sokl ani nožky – druh soklu změní cabinet.setCorpus › plinthStyle`,
      );
    return cabinetSetCorpus.run(model, { cabinetId, legs }, ctx);
  },
});
