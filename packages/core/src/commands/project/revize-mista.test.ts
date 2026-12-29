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

/** Tři podlaží; druhé začíná v `second` (3000 = navazuje na přízemí). */
function stack(second = 3000) {
  const f = fixture();
  const [s2 = ''] = f.run('storey.create', { name: '2.NP', elevation: second, height: 3000 });
  const [s3 = ''] = f.run('storey.create', { name: '3.NP', elevation: second + 3000, height: 2800 });
  f.run('storey.update', { storeyId: f.storeyId, height: 3000 });
  const levels = () =>
    [f.storeyId, s2, s3].map((id) => [f.model.storeys[id]?.elevation, f.model.storeys[id]?.height]);
  return { f, s2, s3, levels };
}

it(`${R}: zvednuté podlaží natáhne to, na které navazuje; pod sousední podlaží ho dát nejde`, () => {
  const { f, s2, levels } = stack();
  f.run('storey.update', { storeyId: s2, elevation: 3200 });
  expect(levels()).toEqual([
    [0, 3200],
    [3200, 3000],
    [6200, 2800],
  ]);
  const low = f.editor.execute('storey.update', { storeyId: s2, elevation: 0 });
  expect(!low.ok && low.error.message).toMatch(/nad podlažím/);
});

it(`${R}: oprava úrovně beze změny stavby drží sousední podlaží na místě a navázané výšky se dorovnají`, () => {
  const { f, s2, levels } = stack();
  f.run('storey.update', { storeyId: s2, elevation: 3200, keepElements: true });
  expect(levels()).toEqual([
    [0, 3200],
    [3200, 2800],
    [6000, 2800],
  ]);
});

it(`${R}: smazání podlaží nechá pohledy ostatních podlaží`, () => {
  const { f, s2, s3 } = stack();
  const styleId = f.style('Projekt');
  const [own = ''] = f.run('view.create', { storeyId: f.storeyId, styleId, scale: 100 });
  const [upper = ''] = f.run('view.create', { storeyId: s2, styleId, scale: 50 });
  const views = () => Object.keys(f.model.views);
  const rest = views().filter((id) => f.model.views[id]?.storeyId !== s3);
  f.run('storey.delete', { storeyId: s3 });
  expect(views()).toEqual(rest);
  expect(rest).toEqual(expect.arrayContaining([own, upper]));
});
