// Náhodné příkazy v CI 2154 (základ 6, celistvost): `dormer.delete` nechal výškové kóty s odkazem na otvor v nadezdívce,
// který vikýř u fasády vytvořil a se sebou zase zrušil. Kóty k otvoru zanikají s ním, ať ho zruší kdokoli.
import { describe, expect, it } from 'vitest';
import { dormerGaps } from '../dormer/knee-gap.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { Model } from '../model/types.ts';
import { sceneEditor } from '../testing/scene-editor.ts';

const T = 'základ 6 / kóty zaniklého otvoru';
const errors = (m: Model) => checkIntegrity(m, { errorsOnly: true }).map((i) => i.message);

function setup() {
  const { editor, run } = sceneEditor('vikyr-typ');
  const m = () => editor.model;
  const dormer = Object.values(m().dormers).find((d) => dormerGaps(m(), d.id).length);
  const gap = dormer && dormerGaps(m(), dormer.id)[0];
  if (!dormer || !gap) throw new Error('vikýř s otvorem v nadezdívce chybí');
  const [front = ''] = run('section.create', {
    ...{ kind: 'elevation', start: { x: -2000, y: -3000 }, end: { x: 12000, y: -3000 }, direction: 'left' },
  });
  const sectionId = Object.values(m().sections).find((s) => s.name === 'Řez vikýřem')?.id ?? '';
  return { editor, run, m, dormer, gap, front, sectionId };
}

describe(T, () => {
  it(`${T}: smazaný vikýř vezme výškové kóty otvoru v nadezdívce i svých oken, Zpět je vrátí`, () => {
    const x = setup();
    for (const sectionId of [x.sectionId, x.front]) x.run('levelDim.openings', { sectionId });
    const of = () =>
      Object.values(x.m().levelDims).filter((d) => d.ref.kind === 'opening' && d.ref.openingId === x.gap.id);
    expect(of().length).toBeGreaterThan(0);
    const before = x.m();
    x.run('dormer.delete', { dormerIds: [x.dormer.id] });
    expect(x.m().openings[x.gap.id]).toBeUndefined();
    expect(of()).toEqual([]);
    expect(errors(x.m())).toEqual([]);
    x.editor.undo();
    expect(x.m()).toBe(before);
  });

  it(`${T}: kóty k jiným otvorům zůstanou`, () => {
    const x = setup();
    for (const sectionId of [x.sectionId, x.front]) x.run('levelDim.openings', { sectionId });
    const left = () =>
      Object.values(x.m().levelDims).filter(
        (d) => d.ref.kind === 'opening' && x.m().openings[d.ref.openingId],
      );
    const other = Object.values(x.m().dormers).find((d) => d.id !== x.dormer.id);
    x.run('dormer.delete', { dormerIds: [other?.id] });
    const gapDims = left().filter((d) => d.ref.kind === 'opening' && d.ref.openingId === x.gap.id);
    expect(gapDims.length).toBeGreaterThan(0);
    expect(errors(x.m())).toEqual([]);
  });
});
