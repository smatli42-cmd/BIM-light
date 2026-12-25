import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { revealAreas } from '../reveal/area.ts';
import { buildSample, findSample, type Sample } from './index.ts';

const P = 'navrh-nastaveni-zobrazeni / O1, ukázka osteni';

describe(P, () => {
  const m = buildSample(findSample('osteni') as Sample, sequentialIds());
  const openings = Object.values(m.openings);

  it(`${P}: všechny výplně mají omítku i zateplení v ostění, jen přepsaný kus ne`, () => {
    const kinds = openings.map((o) => [...new Set(revealAreas(m, o).map((r) => r.kind))].sort().join('+'));
    expect(kinds).toHaveLength(8);
    expect(kinds.filter((k) => k === '')).toHaveLength(1);
    expect(kinds.filter((k) => k === 'finish+insulation')).toHaveLength(7);
  });

  it(`${P}: právě jedno okno má nahoře jinou tloušťku zateplení než na stranách`, () => {
    const eps = openings.map((o) => revealAreas(m, o).find((r) => r.kind === 'insulation'));
    expect(eps.filter((r) => r && r.thickness !== r.thicknessTop)).toMatchObject([
      { thickness: 40, thicknessTop: 90 },
    ]);
  });

  it(`${P}: model je celistvý`, () => {
    expect(checkIntegrity(m)).toEqual([]);
  });
});
