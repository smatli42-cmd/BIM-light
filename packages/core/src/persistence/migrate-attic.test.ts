// Převod 196 → 197 (podhled v podkroví P10): starší podhled zůstane vodorovný a beze změny, nový přežije uložení.
import { describe, expect, it } from 'vitest';
import { atticPath, solvedCeilings } from '../ceiling/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { SCHEMA_VERSION, type Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { DEV_STEPS } from './migrations-dev.ts';
import { parseProject, serializeProject } from './project-file.ts';

const sample = (key: string): Model => buildSample(findSample(key)!, sequentialIds());

describe('navrh-podhledy P10: formát', () => {
  it('navrh-podhledy P10: podhled ze staršího souboru zůstane vodorovný a nic neztratí', () => {
    const old = JSON.parse(JSON.stringify(sample('podhledy-kazety')));
    const next = DEV_STEPS[196]?.(JSON.parse(JSON.stringify(old)));
    expect(next).toEqual(old);
    expect(Object.values(old.ceilings as Model['ceilings']).filter((c) => c.attic)).toEqual([]);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(197);
  });

  it('navrh-podhledy P10: podkroví po uložení a otevření vede stejně', () => {
    const m = sample('podhledy-podkrovi');
    const read = parseProject(serializeProject(m));
    if (!read.ok) throw new Error('Soubor nejde otevřít');
    const back = read.model;
    const paths = (x: Model) => solvedCeilings(x).map((s) => atticPath(x, s.ceiling.id));
    expect(paths(back)).toEqual(paths(m));
    expect(back.ceilings).toEqual(m.ceilings);
  });
});
