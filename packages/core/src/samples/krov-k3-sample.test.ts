import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { beamEnds } from '../commands/beam/join.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Beam } from '../beam/types.ts';
import { buildSample, findSample } from './index.ts';

function scene() {
  const s = findSample('krov-stolice');
  if (!s) throw new Error('Chybí ukázka krov-stolice');
  const newId = sequentialIds();
  return new Editor(buildSample(s, newId), { registry: createCoreRegistry(), newId });
}

const beams = (ed: Editor, role: string) =>
  Object.values(ed.model.elements).filter((e): e is Beam => e.category === 'beam' && e.role === role);
const top = (ed: Editor, b: Beam) => Math.round(beamEnds(ed.model, b)[1]?.point.z ?? 0);

describe('pokyn uživatele 2026-11-26 / K3: scéna krov-stolice', () => {
  it('K3 / krov-stolice: 7 propojených vazeb, sloupky a pásky připojené; zvednutí vaznice je protáhne ve všech kopiích', () => {
    const ed = scene();
    const groups = Object.values(ed.model.groups).filter(
      (g) => ed.model.groupTypes[g.typeId]?.name === 'Vazba V1',
    );
    expect(groups).toHaveLength(7);
    expect(beams(ed, 'post').filter((b) => b.typeId !== 'beam-type-rhs-100-5')).toHaveLength(14);
    expect(
      Object.keys(ed.model.dimensions).length + Object.keys(ed.model.sectionDims).length,
    ).toBeGreaterThan(1);
    const purlin = beams(ed, 'purlin')[0] as Beam;
    const r = ed.execute('beam.move', { beamIds: [purlin.id], vector: { x: 0, y: 0, z: 300 } });
    expect(r.ok).toBe(true);
    const timberPosts = beams(ed, 'post').filter((b) => b.typeId !== 'beam-type-rhs-100-5');
    const sameSide = timberPosts.filter((p) => Math.abs(p.start.x - purlin.start.x) < 1);
    expect(sameSide.map((p) => top(ed, p))).toEqual(Array(7).fill(2700));
    expect(beams(ed, 'trimmer')).toHaveLength(1);
  });
});

describe('pokyn uživatele 2026-11-29 / schéma krovu: scéna krov-schema', () => {
  it('schéma krovu / krov-schema: prvky 1–7 (pozednice, krokve, 2 vaznice, kleštiny, hambalek, sloupky, vzpěry), podezdívka = stěna', () => {
    const s = findSample('krov-schema');
    if (!s) throw new Error('Chybí ukázka krov-schema');
    const m = buildSample(s, sequentialIds());
    const roles = new Set(Object.values(m.elements).flatMap((e) => (e.category === 'beam' ? [e.role] : [])));
    for (const r of ['wallplate', 'rafter', 'purlin', 'collar', 'collarBeam', 'post', 'strut'])
      expect(roles.has(r as never)).toBe(true);
    expect(Object.values(m.elements).some((e) => e.category === 'wall')).toBe(true);
    expect(Object.values(m.sections).some((x) => x.name === 'Řez A')).toBe(true);
  });
});
