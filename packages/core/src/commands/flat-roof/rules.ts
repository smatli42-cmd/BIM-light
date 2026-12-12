// Hranice kontroly odvodnění plochých střech v projektu (STAV-plocha-strecha P3, bod 7). Kontroly jsou
// varování (dotaz roof.drainageCheck, model.check).
import { drainageRules } from '../../flat-roof/check.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';

type Params = { minSlope?: number; minValleySlope?: number; clearance?: number; areaPerDrain?: number };

export const projectSetDrainageRules = defineCommand<Params>({
  name: 'project.setDrainageRules',
  label: 'Kontroly odvodnění',
  description:
    'Nastaví hranice kontroly odvodnění plochých střech: minSlope = nejmenší spád ploch v % (výchozí 1,75 ' +
    '= 1° podle ČSN 73 1901), minValleySlope = nejmenší spád úžlabí v % (0,5), clearance = nejmenší odstup ' +
    'vpusti od atiky a prostupu v mm (1000), areaPerDrain = největší plocha k vpusti DN 100 v m² (250, jiné ' +
    'DN úměrně ploše průřezu). Neuvedené hodnoty zůstanou.',
  group: 'Projekt',
  params: S.object(
    {
      minSlope: S.number('% (0–10)', { minimum: 0, maximum: 10 }),
      minValleySlope: S.number('% (0–10)', { minimum: 0, maximum: 10 }),
      clearance: S.number('mm (0–10000)', { minimum: 0, maximum: 10000 }),
      areaPerDrain: S.number('m² (> 0)', { exclusiveMinimum: 0, maximum: 100000 }),
    },
    [],
  ),
  run(model, p) {
    const next = { ...drainageRules(model), ...p };
    return { model: { ...model, project: { ...model.project, drainageRules: next } } };
  },
});
