// Materiál, který není nikde zapsaný a jádro si ho hledá samo (patka pod schodištěm, šatní tyč, krokve v přesahu):
// úklid ho nechá, smazání na něj upozorní a přejmenování nic nezmění (revize 2026-12-30, knihovna).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { cabinetSolids3d, roofSolids3d, stairSolids3d } from '../solids-3d/index.ts';

const T = 'revize 2026-12-30 / knihovna';
const sample = (key: string) => buildSample(findSample(key) as Sample, sequentialIds());
const run = (m: Model, name: string, params: object) => {
  const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9) });
  const r = e.execute(name, params);
  if (!r.ok) throw new Error(r.error.message);
  return { model: e.model, notes: r.notes ?? [] };
};
const id = (m: Model, name: string) => Object.values(m.materials).find((x) => x.name === name)?.id ?? '';
/** Materiály těles, která si je jádro hledá samo. */
const used = (m: Model) =>
  [
    ...Object.values(m.stairs).flatMap((s) => stairSolids3d(m, s)),
    ...Object.values(m.cabinets).flatMap((c) => cabinetSolids3d(m, c)),
    ...Object.values(m.elements).flatMap((e) => (e.category === 'roof' ? roofSolids3d(m, e) : [])),
  ].map((s) => s.materialId);

const CASES = [
  ['nz5-schodiste-krov', 'Beton prostý', /patky pod schodištěm/],
  ['linka', 'Ocel', /šatní tyče/],
  ['presah-strechy', 'Dřevo', /krokve/],
] as const;

describe(`${T}: materiál, který si program hledá sám`, () => {
  it.each(CASES)(`${T}: %s – úklid i přejmenování „%s“ nechá tělesa beze změny`, (key, name) => {
    const m = sample(key);
    const before = used(m);
    expect(before).toContain(id(m, name));
    expect(used(run(m, 'material.purgeUnused', {}).model)).toEqual(before);
    expect(used(run(m, 'material.update', { materialId: id(m, name), name: 'Jiný název' }).model)).toEqual(
      before,
    );
  });

  it.each(CASES)(`${T}: %s – smazání „%s“ řekne, co z něj bylo`, (key, name, what) => {
    const m = sample(key);
    const { notes } = run(m, 'material.delete', { materialId: id(m, name), replacementId: id(m, 'Zdivo keramické') || Object.keys(m.materials)[0] }); // prettier-ignore
    expect(notes.join()).toMatch(what);
    const free = run(m, 'material.create', { name: 'Volný', category: 'Ostatní', color: '#123456', hatchId: Object.values(m.materials)[0]?.hatchId }); // prettier-ignore
    expect(run(free.model, 'material.delete', { materialId: id(free.model, 'Volný') }).notes).toEqual([]);
  });
});
