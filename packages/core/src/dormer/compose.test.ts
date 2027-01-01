// docs/navrh-podkrovi-detaily.md 4, „Co má vyjít“ 6–8: odpojený vikýř jde složit zpět podle tvaru dílů.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { scheduleTable } from '../schedule/table.ts';
import { fixture, room } from '../testing/fixture.ts';
import { dormerCeiling } from './ceiling-part.ts';
import { dormerElements, dormerHoles } from './generate.ts';
import { dormerGaps } from './knee-gap.ts';
import type { Dormer } from './types.ts';

const P = 'navrh-podkrovi-detaily 4';
const FACADE = {
  ...{ front: 'facade', eaveDistance: 0, width: 3400, frontHeight: 2700, roofTo: 'slope', slope: 6 },
  overhangFront: 450,
};

function scene(over: Record<string, unknown> = FACADE) {
  const f = fixture();
  const walls = room(f, 12000, 10000);
  const [roofId] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 35, refOffset: 1200 },
    ...{ rect: { a: vec(0, 0), b: vec(12000, 10000) }, overhang: 500 },
  });
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  const window = { count: 2, template: 'okno-2k', sill: 900 };
  const [id] = f.run('dormer.create', { roofId, edge: 0, along: 6000, window, ...over });
  const part = (key: string) =>
    [...dormerElements(f.model, id!), ...dormerHoles(f.model, id!)].find((e) => e.generator?.key === key)!.id;
  const ids = Object.fromEntries(['front', 'cheekA', 'cheekB', 'roof', 'hole'].map((k) => [k, part(k)]));
  const only = () => Object.values(f.model.dormers)[0]!;
  return { f, id: id!, ids, only };
}

/** Všechno, co vikýř určuje, bez jeho id (nový vikýř má nové). */
function content(m: Model, d: Dormer) {
  const plain = (x: object) => JSON.parse(JSON.stringify(x).replaceAll(d.id, 'VIKYR')) as unknown;
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
  const c = dormerCeiling(m, d.id);
  return plain({
    dormer: { ...d, id: '' },
    parts: [...dormerElements(m, d.id), ...dormerHoles(m, d.id), ...dormerGaps(m, d.id)].sort(byId),
    ceiling: c ?? null,
    windows: Object.values(m.openings)
      .filter((o) => o.fill)
      .sort(byId),
  });
}
const tables = (m: Model) =>
  Object.values(m.schedules).map((s) => JSON.stringify(scheduleTable(m, s.id)).replace(/"\d{10,}"/g, '""'));

describe(P, () => {
  const KINDS: [string, Record<string, unknown>][] = [
    ['v líci fasády se sklonem 6°', FACADE],
    [
      'na střeše na hřeben',
      { front: 'roof', eaveDistance: 800, width: 2600, frontHeight: 1600, roofTo: 'ridge' },
    ],
    ['na střeše 300 pod hřebenem', { eaveDistance: 800, width: 2600, frontHeight: 1400, ridgeDrop: 300 }],
    ['s dutým okapem a rovným podhledem', { ...FACADE, eave: 'hollow', eaveHeight: 350, flatCeiling: true }],
    ['s podhledem až k šikmině', { ...FACADE, flatCeiling: true, clearHeight: 2690 }],
  ];
  for (const [name, over] of KINDS)
    it(`${P} / 6: vikýř ${name} po odpojení a složení má stejné míry, okna i výkazy`, () => {
      const s = scene(over);
      const before = { content: content(s.f.model, s.only()), tables: tables(s.f.model) };
      s.f.run('dormer.detach', { dormerIds: [s.id] });
      expect(s.f.model.dormers).toEqual({});
      s.f.run('dormer.compose', { elementId: s.ids['cheekA'] });
      expect(content(s.f.model, s.only())).toEqual(before.content);
      expect(tables(s.f.model)).toEqual(before.tables);
    });

  it(`${P} / 6: složit jde z kteréhokoli dílu`, () => {
    const s = scene();
    s.f.run('dormer.detach', { dormerIds: [s.id] });
    for (const id of Object.values(s.ids)) {
      s.f.run('dormer.compose', { elementId: id });
      expect(s.only().settings).toMatchObject({ width: 3400, frontHeight: 2700, slope: 6 });
      s.f.editor.undo();
      expect(s.f.model.dormers).toEqual({});
    }
  });

  it(`${P} / 7: bočnice s jiným typem zůstane ručně upravená, vikýř má původní míry`, () => {
    const s = scene();
    const settings = s.only().settings;
    s.f.run('dormer.detach', { dormerIds: [s.id] });
    const other = Object.values(s.f.model.wallTypes).find(
      (t) => t.id !== (s.f.model.elements[s.ids['cheekB']!] as { typeId: string }).typeId,
    )!;
    s.f.run('wall.setType', { wallIds: [s.ids['cheekB']], typeId: other.id });
    const r = s.f.editor.execute('dormer.compose', { elementId: s.ids['front'] });
    expect(r.ok).toBe(true);
    expect(JSON.stringify(r)).toContain('pravá bočnice');
    expect(s.only().settings).toEqual(settings);
    const locked = dormerElements(s.f.model, s.only().id).filter((e) => e.generator?.locked);
    expect(locked.map((e) => e.id)).toEqual([s.ids['cheekB']]);
    s.f.run('dormer.update', { dormerId: s.only().id, width: 3000 });
    expect(s.f.model.elements[s.ids['cheekB']!]).toMatchObject({ typeId: other.id });
  });

  it(`${P} / 8: bez levé bočnice nic nezmění a napíše „Chybí levá bočnice“`, () => {
    const s = scene();
    s.f.run('dormer.detach', { dormerIds: [s.id] });
    s.f.run('selection.delete', { wallIds: [s.ids['cheekA']] });
    const before = s.f.model;
    const r = s.f.editor.execute('dormer.compose', { elementId: s.ids['front'] });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).toContain('Chybí levá bočnice');
    expect(s.f.model).toBe(before);
  });

  it(`${P} / 8: bez střechy nebo otvoru a u obyčejné stěny napíše proč`, () => {
    const s = scene();
    const fails = (elementId: string | undefined) =>
      JSON.stringify(s.f.editor.execute('dormer.compose', { elementId }));
    expect(fails(s.ids['front'])).toContain('už patří vikýři');
    s.f.run('dormer.detach', { dormerIds: [s.id] });
    s.f.run('selection.delete', { slabOpeningIds: [s.ids['hole']] });
    expect(fails(s.ids['front'])).toContain('Chybí otvor v hlavní střeše');
    s.f.run('selection.delete', { roofIds: [s.ids['roof']] });
    expect(fails(s.ids['cheekB'])).toContain('Chybí střecha vikýře');
  });

  it(`${P}: složený vikýř je zase jeden celek a jde jedním krokem vrátit`, () => {
    const s = scene({ ...FACADE, flatCeiling: true });
    s.f.run('dormer.detach', { dormerIds: [s.id] });
    const before = s.f.model;
    s.f.run('dormer.compose', { elementId: s.ids['roof'] });
    s.f.run('dormer.update', { dormerId: s.only().id, along: 6600 });
    expect(s.f.model.slabOpenings[s.ids['hole']!]?.generator?.locked).toBe(false);
    s.f.editor.undo();
    s.f.editor.undo();
    expect(s.f.model).toEqual(before);
  });
});
