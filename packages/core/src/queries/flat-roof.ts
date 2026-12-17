// Dotazy pro AI: spád ploché střechy (plocha-strecha P1), kontrola odvodnění a typy vpustí (P3).
import { S } from '../commands/schema.ts';
import { slabOf } from '../commands/slab/shared.ts';
import { checkDrainage, slabDrainageIssues, type DrainageIssue } from '../flat-roof/check.ts';
import { FLAT_ROOF_LIBRARY } from '../flat-roof/library.ts';
import { drainageReport } from '../flat-roof/report.ts';
import { defineQuery } from './types.ts';

export const slabDrainage = defineQuery<{ slabId: string }, unknown>({
  name: 'slab.drainage',
  label: 'Spád střechy',
  description:
    'Spád desky ploché střechy: nastavení (mode, slope %, minThickness), vpusti, hřbety a úžlabí (úsečky), ' +
    'šipky spádu, horní líc v nejnižším a nejvyšším bodě (mm nad ±0), nejmenší a největší tloušťka spádové ' +
    'vrstvy a její objem (m³); problem = proč spád není (bez funkce Střecha, bez spádové vrstvy, bez vpusti).',
  group: 'Plochá střecha',
  params: S.object({ slabId: S.id }, ['slabId']),
  run: (m, p) => drainageReport(m, slabOf(m, p.slabId)),
});

export const roofDrainageCheck = defineQuery<{ slabId?: string; storeyId?: string }, DrainageIssue[]>({
  name: 'roof.drainageCheck',
  label: 'Kontrola odvodnění',
  description:
    'Varování odvodnění plochých střech (STAV-plocha-strecha P3): drainCount (méně než 2 vpusti a žádný ' +
    'pojistný přepad), drainEdge (vpusť blíž než clearance k atice nebo prostupu), drainArea (plocha k vpusti ' +
    'nad mezí podle DN), slope (spád pod minSlope), valley (úžlabí pod minValleySlope), scupper (přepad výš ' +
    'než vytažení hydroizolace). Hranice: project.setDrainageRules. Jen deska slabId, nebo podlaží storeyId.',
  group: 'Plochá střecha',
  params: S.object({ slabId: S.id, storeyId: S.id }, []),
  run: (m, p) => (p.slabId ? slabDrainageIssues(m, slabOf(m, p.slabId)) : checkDrainage(m, p.storeyId)),
});

export const drainTypeList = defineQuery<Record<string, never>, unknown>({
  name: 'drainType.list',
  label: 'Typy vpustí',
  description: 'Typy vpustí projektu: id, name (značka), kind (druh), diameter (DN) a počet vpustí s typem.',
  group: 'Plochá střecha',
  params: S.object({}, []),
  run: (m) =>
    Object.values(m.drainTypes).map((t) => ({
      ...t,
      count: Object.values(m.drains).filter((d) => d.typeId === t.id).length,
    })),
});

export const slabTypeLibrary = defineQuery<Record<string, never>, unknown>({
  name: 'slabType.library',
  label: 'Vzory skladeb ploché střechy',
  description:
    'Vzory skladeb ploché střechy (plocha-strecha P4): klíč (pro slabType.load), název, vrstvy odspodu (klíč ' +
    'materiálu, tloušťka, funkce, variable slope = spádová / level = vyrovnávací) a zda je vzor už v projektu.',
  group: 'Plochá střecha',
  params: S.object({}, []),
  run: (m) =>
    FLAT_ROOF_LIBRARY.map((t) => ({
      key: t.key,
      name: t.name,
      mark: t.mark,
      layers: t.layers,
      inProject: Object.values(m.slabTypes).some((x) => x.source?.itemId === t.key),
    })),
});
