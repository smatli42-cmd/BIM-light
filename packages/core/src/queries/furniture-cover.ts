// Dotaz: zakrytí nábytku v půdorysu a proč (STAV-zakryvani-pudorys 4).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { coverRow, coverRows } from '../plan-cover/report.ts';
import { defineQuery } from './types.ts';

export const furniturePlanCover = defineQuery<{ viewId: string; elementId?: string }, unknown>({
  name: 'furniture.planCover',
  label: 'Zakrytí nábytku v půdorysu',
  description:
    'Které kusy nábytku (skříně, předměty, pracovní desky) jsou v půdorysu viewId zakryté a čím: state visible ' +
    '/ partly / covered / notDrawn (kus nad rovinou řezu, který styl nekreslí), percent = zakrytá část čar, ' +
    'top = nejvyšší bod nad podlahou (mm), order = pořadí (auto podle výšky, top, bottom – mění ' +
    'furniture.setPlanOrder), aboveCutPlane = volba stylu pro kus celý nad rovinou řezu (cover / dashed / ' +
    'none – položka kresby furniture.above), coveredBy = kusy, které ho zakrývají, s důvodem reason: height ' +
    '(je výš) nebo order (ruční pořadí). S elementId jen jeden kus.',
  group: 'Nábytek',
  params: S.object({ viewId: S.id, elementId: S.id }, ['viewId']),
  run(m, p) {
    const view = m.views[p.viewId] ?? fail('not-found', `Půdorys ${p.viewId} neexistuje`);
    if (!p.elementId) return coverRows(m, view);
    return coverRow(m, view, p.elementId) ?? fail('not-found', 'Kus se v tomto půdorysu nekreslí');
  },
});
