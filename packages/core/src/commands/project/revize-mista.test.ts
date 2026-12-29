// Místa příkazů projektu a podlaží, která do revize 2026-12-29 nehlídal žádný test (vložená chyba prošla).
import { expect, it } from 'vitest';
import { fixture } from '../../testing/fixture.ts';

const R = 'revize 2026-12-29 / projekt';

it(`${R}: poloha projektu na mapě nechá název a ostatní údaje projektu`, () => {
  const f = fixture();
  f.run('project.setInfo', { values: { projectName: 'Dům u lesa', jobNumber: '12-01' } });
  const { georef: _g, ...before } = f.model.project;
  const georef = { sjtskY: 600000, sjtskX: 1100000, rotationDeg: 12, elevationBpv: 251.5 };
  f.run('project.setGeoreference', georef);
  const { georef: now, ...after } = f.model.project;
  expect(now).toEqual(georef);
  expect(after).toEqual(before);
});

it(`${R}: samotná výška podlaží nechá jeho úroveň a posune podlaží nad ním`, () => {
  const f = fixture();
  const [s2 = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [s3 = ''] = f.run('storey.create', { name: '3.NP', elevation: 6000, height: 2800 });
  f.run('storey.update', { storeyId: s2, height: 3300 });
  expect(f.model.storeys[s2]).toMatchObject({ elevation: 3000, height: 3300 });
  expect(f.model.storeys[s3]).toMatchObject({ elevation: 6300, height: 2800 });
  // A naopak: samotná úroveň nechá výšku.
  f.run('storey.update', { storeyId: s3, elevation: 6500 });
  expect(f.model.storeys[s3]).toMatchObject({ elevation: 6500, height: 2800 });
});
