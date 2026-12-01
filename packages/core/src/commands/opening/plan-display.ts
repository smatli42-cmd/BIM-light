// Příkaz: zobrazení otvoru v půdorysu (Archicad „Zobrazení v půdorysu“, STAV-rovina-rezu Rozhodl Code 3).
// auto = pravidlo (otvor nad rovinou řezu s parapetem pod 2 000 mm se řeže ve středu své výšky, výš
// čárkovaně), cut = vždy řezem, overhead = vždy čárkovaně jako nad rovinou. Mění jen kresbu půdorysu.
import type { Id } from '../../ids/index.ts';
import { putOpenings } from '../../model/update.ts';
import { PLAN_DISPLAYS, type PlanDisplay } from '../../opening/types.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { OPENING_IDS, openingOf } from './shared.ts';

export const openingSetPlanDisplay = defineCommand<{ openingIds: Id[]; display: PlanDisplay }>({
  name: 'opening.setPlanDisplay',
  label: 'Zobrazení v půdorysu',
  description:
    'Jak se otvor (okno, dveře, nika) kreslí v půdorysu vůči rovině řezu: auto = otvor protínající ' +
    'rovinu řezu se řeže v ní, otvor nad rovinou s parapetem pod 2 000 mm nad podlažím se řeže ve středu ' +
    'své výšky (rovina řezu se v jeho místě zvedne), vyšší (nadsvětlík) čárkovaně; cut = vždy řezem; ' +
    'overhead = vždy čárkovaně jako nad rovinou řezu. Výšku řezu ukáže opening.list (planCutHeight).',
  group: 'Otvor',
  params: S.object(
    {
      openingIds: OPENING_IDS,
      display: S.enumOf(PLAN_DISPLAYS, 'auto / cut (řezem) / overhead (čárkovaně)'),
    },
    ['openingIds', 'display'],
  ),
  run(model, p) {
    const ops = p.openingIds.map((id) => {
      const { planDisplay: _d, ...o } = openingOf(model, id);
      return p.display === 'auto' ? o : { ...o, planDisplay: p.display };
    });
    return { model: putOpenings(model, ops) };
  },
});
