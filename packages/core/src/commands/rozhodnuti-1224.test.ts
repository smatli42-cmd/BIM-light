// Rozhodnutí 2026-12-24 (docs/revize/2026-12-24-k-rozhodnuti.md), body 15, 16, 25, 40 a 41.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { defaultSchedules } from '../schedule/defaults.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { sectionGrips } from '../section/grips.ts';
import type { Section } from '../section/types.ts';
import { bareHouse } from '../testing/foundation-house.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { frameSize } from '../window/describe.ts';

const N = 'k rozhodnutí 12-24';
const refused = (f: Fixture, name: string, p: unknown) => {
  const r = f.editor.execute(name, p);
  return r.ok ? 'prošlo' : r.error.message;
};

describe(`${N} / bod 15 (RV-38): okno typu v řezu`, () => {
  const scene = () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(6000, 0));
    const [win = ''] = f.run('window.place', { wallId: wall, template: 'okno-1k', center: vec(3000, 0) });
    const [id = ''] = f.run('section.create', { start: vec(3000, -2000), end: vec(3000, 5000) });
    return { f, win, s: f.model.sections[id] as Section };
  };

  it(`${N} / bod 15: okno má jen úchop parapetu a jeho tažení okno posune beze změny výšky`, () => {
    const { f, win, s } = scene();
    const grips = sectionGrips(f.model, s, [win]);
    expect(grips.map((g) => [g.edge, g.label])).toEqual([['bottom', 'Parapet']]);
    const before = f.model.openings[win]!;
    f.run('element.setEdgeLevel', { elementId: win, edge: 'bottom', z: grips[0]!.z + 150 });
    const after = f.model.openings[win]!;
    expect([after.sill - before.sill, after.height]).toEqual([150, before.height]);
    expect(sectionGrips(f.model, s, [win])[0]!.z).toBeCloseTo(grips[0]!.z + 150, 6);
  });

  it(`${N} / bod 15: horní hranu příkaz odmítne srozumitelně`, () => {
    const { f, win } = scene();
    expect(refused(f, 'element.setEdgeLevel', { elementId: win, edge: 'top', z: 2500 })).toMatch(
      /určuje typ/,
    );
  });
});

describe(`${N} / bod 16 (RV-84): plné posuvné dveře`, () => {
  it.each([
    ['dvere-posuvne', 900, 1970],
    ['dvere-1k', null, null],
  ])(`${N} / bod 16: šablona %s má spáru 0`, (template, w, h) => {
    const f = fixture();
    const [id = ''] = f.run('windowType.create', { template });
    const t = f.model.windowTypes[id]!;
    expect(t.joint).toBe(0);
    expect(frameSize(t)).toEqual({ width: w ?? t.width, height: h ?? t.height });
  });

  it(`${N} / bod 16: prosklené balkonové dveře si spáru 10 nechají`, () => {
    const f = fixture();
    const [id = ''] = f.run('windowType.create', { template: 'dvere-balkonove' });
    expect(f.model.windowTypes[id]!.joint).toBe(10);
  });
});

describe(`${N} / bod 25: výkaz základů`, () => {
  it(`${N} / bod 25: je mezi výchozími výkazy projektu a má řádky základů`, () => {
    const h = bareHouse();
    const def = Object.values(h.model.schedules).find((d) => d.source === 'footings')!;
    expect(def.name).toBe('Výkaz základů');
    expect(Object.values(defaultSchedules())).toContainEqual(def);
    h.run('foundation.createUnderWalls', { bottom: -1300, top: { at: 'host', offset: 0 } });
    expect(computeSchedule(h.model, def).rows.length).toBeGreaterThan(0);
  });
});

describe(`${N} / bod 40 (09-6): tloušťka stěny bez zbytečných typů`, () => {
  it(`${N} / bod 40: 300 → 350 → 300 → 350 založí jediný typ a řekne o něm`, () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(4000, 0));
    f.run('wall.setThickness', { wallId: w, thickness: 300 });
    const start = f.wall(w).typeId;
    const count = Object.keys(f.model.wallTypes).length;
    const r = f.editor.execute('wall.setThickness', { wallId: w, thickness: 350 });
    expect(r.ok && r.notes?.join()).toMatch(/Vznikl nový typ stěny „.*350“/);
    const wider = f.wall(w).typeId;
    f.run('wall.setThickness', { wallId: w, thickness: 300 });
    expect(f.wall(w).typeId).toBe(start);
    f.run('wall.setThickness', { wallId: w, thickness: 350.1 });
    f.run('wall.setThickness', { wallId: w, thickness: 350 });
    expect(f.wall(w).typeId).toBe(wider);
    expect(Object.keys(f.model.wallTypes)).toHaveLength(count + 2);
  });

  it(`${N} / bod 40: stejná tloušťka nechá stěně její typ, i když má stejnou skladbu jiný typ`, () => {
    const f = fixture();
    const [copy = ''] = f.run('wallType.duplicate', { typeId: f.type('Zdivo 300'), name: 'Zdivo kopie' });
    const [w = ''] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: copy,
      path: { kind: 'line', start: vec(0, 0), end: vec(4000, 0) },
    });
    f.run('wall.setThickness', { wallId: w, thickness: 300 });
    expect(f.wall(w).typeId).toBe(copy);
  });
});

describe(`${N} / bod 41 (16-4, 17-3): názvy a značky typů oken a desek`, () => {
  it(`${N} / bod 41: druhá kopie typu okna dostane číslo, obsazený název se odmítne`, () => {
    const f = fixture();
    const [a = ''] = f.run('windowType.create', { template: 'okno-1k' });
    const copies = [1, 2, 3].map(() => f.run('windowType.duplicate', { typeId: a })[0] ?? '');
    const names = copies.map((id) => f.model.windowTypes[id]!.name);
    const base = f.model.windowTypes[a]!.name;
    expect(names).toEqual([`${base} kopie`, `${base} kopie (2)`, `${base} kopie (3)`]);
    const [second = ''] = f.run('windowType.create', { template: 'okno-1k' });
    expect(f.model.windowTypes[second]!.name).toBe(`${base} (2)`);
    expect(refused(f, 'windowType.update', { typeId: copies[0], name: base })).toMatch(/už v projektu je/);
  });

  it(`${N} / bod 41: kopie typu desky dostane volný název i značku, obsazený název se odmítne`, () => {
    const f = fixture();
    const src = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')!;
    const ids = [1, 2].map(() => f.run('slabType.duplicate', { typeId: src.id })[0] ?? '');
    const copies = ids.map((id) => f.model.slabTypes[id]!);
    expect(copies.map((t) => t.name)).toEqual([`${src.name} – kopie`, `${src.name} – kopie (2)`]);
    expect(new Set([src, ...copies].map((t) => t.mark)).size).toBe(3);
    expect(refused(f, 'slabType.update', { typeId: ids[0], name: src.name })).toMatch(/už v projektu je/);
    expect(refused(f, 'slabType.update', { typeId: ids[0], loadBearing: false })).toBe('prošlo');
  });
});
