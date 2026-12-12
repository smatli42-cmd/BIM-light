// Dotaz project.summary (etapa K0): stručný přehled projektu pro AI na začátku práce – podlaží s výškami,
// schodiště s popisem a počtem nálezů, pohledy a počty prvků. Podrobnosti dávají project.info a seznamy.
import { S } from '../commands/schema.ts';
import { storeysOf } from '../model/storeys.ts';
import { RECORD_PARTS } from '../integrity/names.ts';
import { stepsLabel } from '../stair/calc.ts';
import { stairFindings } from '../stair/checks.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { defineQuery } from './types.ts';

const COUNTED = [
  'elements',
  'openings',
  'slabOpenings',
  'rooms',
  'stairs',
  'railings',
  'cabinets',
  'items',
  'dimensions',
] as const;

export const projectSummary = defineQuery<Record<string, never>, unknown>({
  name: 'project.summary',
  label: 'Souhrn projektu',
  description:
    'Stručný přehled projektu: name, storeys odspodu (id, name, elevation = úroveň nad ±0, height = ' +
    'konstrukční výška, mm), stairs (id, podlaží, popis n × h × b, počet nálezů kontroly, error), views (id, ' +
    'název, podlaží) a counts (počty záznamů po částech modelu). Začni tímto dotazem.',
  group: 'Projekt',
  params: S.object({}, []),
  examples: [{}],
  run(m) {
    const counts = Object.fromEntries(
      RECORD_PARTS.filter((k) => (COUNTED as readonly string[]).includes(k)).map((k) => [
        k,
        Object.keys(m[k] ?? {}).length,
      ]),
    );
    return {
      name: m.project.name,
      storeys: Object.values(m.buildings)
        .flatMap((b) => storeysOf(m, b.id))
        .map((s) => ({ id: s.id, name: s.name, elevation: s.elevation, height: s.height })),
      stairs: allStairs(m).map((s) => {
        const g = stairGeometry(m, s);
        if (typeof g === 'string') return { id: s.id, storeyId: s.storeyId, error: g };
        const label = stepsLabel(g.steps.risers, g.steps.riser, g.steps.tread);
        return { id: s.id, storeyId: s.storeyId, label, findings: stairFindings(m, s, g).length };
      }),
      views: Object.values(m.views).map((v) => ({ id: v.id, name: v.name, storeyId: v.storeyId })),
      counts,
    };
  },
});
