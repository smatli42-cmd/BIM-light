// Scénář AI pro základy (docs/navrh-zaklady.md, etapa Z1, příklad 9): z věty „založ dům na pasech 600, spára −1,3“
// jeden příkaz se stejným výsledkem jako okno Založit pod stěnami; pak dotazy a úprava jednoho pasu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { aiClient } from '../testing/ai-client.ts';

const N = 'navrh-zaklady Z1/9';

interface Listed {
  footings: { id: string; wallPlace: string; bottom: number; concrete: number; locks: string[] }[];
  total: { concrete: number; formwork: number };
  free: { wallId: string; place: string }[];
}

function house() {
  const ai = aiClient();
  const storeyId = Object.keys(ai.model().storeys)[0]!;
  const type = (name: string) => Object.values(ai.model().wallTypes).find((t) => t.name === name)!.id;
  ai.call('wall.rectangle', {
    storeyId,
    typeId: type('Obvodová zateplená 465'),
    a: vec(0, 0),
    b: vec(10800, 7900),
  });
  ai.call('wall.create', {
    storeyId,
    typeId: type('Nosná zeď 330'),
    path: { kind: 'line', start: vec(0, 4300), end: vec(10800, 4300) },
    autoConnect: true,
  });
  return ai;
}

describe(`${N}: založení domu jednou větou`, () => {
  it(`${N}: command.find najde příkaz podle české věty`, () => {
    const ai = house();
    const names = ai.tools.map((t) => t.name);
    expect(names).toContain('foundation.createUnderWalls');
    expect(names).toContain('foundation.excavation');
  });

  it(`${N}: jeden příkaz = pět pasů, deska a půdorys základů; dotaz vrátí objem i výšky`, () => {
    const ai = house();
    const before = ai.call<Listed>('foundation.list');
    expect(before.free).toHaveLength(5);
    ai.call('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
    const list = ai.call<Listed>('foundation.list');
    expect(list.total).toEqual({ concrete: 14.78, formwork: 24.78 });
    expect(list.footings.every((f) => f.bottom === -1300)).toBe(true);
    expect(list.free).toEqual([]);
    expect(Object.values(ai.model().views).some((v) => v.kind === 'foundation')).toBe(true);
  });

  it(`${N}: „severní pas dej o 25 cm hlouběji a zase vrať“`, () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', {});
    const north = () => ai.call<Listed>('foundation.list').footings.find((f) => f.wallPlace === 'severní')!;
    ai.call('footing.update', { footingIds: [north().id], bottom: -1550 });
    expect(north()).toMatchObject({ bottom: -1550, locks: ['bottom'] });
    const levels = ai.call<{ kind: string; level: number }[]>('foundation.excavation');
    expect(levels.filter((e) => e.kind === 'trench').map((e) => e.level)).toEqual(
      expect.arrayContaining([-1300, -1550]),
    );
    ai.call('footing.resetManual', { footingIds: [north().id] });
    expect(north()).toMatchObject({ bottom: -1300, locks: [] });
  });

  it('návrhy 12-30 / B3: „založ dům jako stávající, jeden pas je nový“', () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', { status: 'existing' });
    const all = () => Object.values(ai.model().footings).map((f) => f.status);
    expect(new Set(all())).toEqual(new Set(['existing']));
    const [id] = Object.keys(ai.model().footings);
    ai.call('footing.update', { footingIds: [id], status: 'new' });
    expect(all().filter((x) => x === 'new')).toHaveLength(1);
  });

  it(`${N}: typ jde zkopírovat, upravit a smazat jen s náhradou`, () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', {});
    const type = Object.keys(ai.model().footingTypes)[0]!;
    const [copy = ''] = ai.call<string[]>('footingType.duplicate', { typeId: type });
    ai.call('footingType.update', { typeId: copy, name: 'Pas do výkopu', pour: 'pit' });
    const id = ai.call<Listed>('foundation.list').footings[0]!.id;
    ai.call('footing.setType', { footingIds: [id], typeId: copy });
    expect(ai.raw('footingType.delete', { typeId: copy }).error?.message).toMatch(/zvol náhradu/);
    ai.call('footingType.delete', { typeId: copy, replacementId: type });
    expect(Object.keys(ai.model().footingTypes)).toEqual([type]);
    // Rozdělený způsob betonáže už není: jedna rýha s pracovním prostorem.
    const trench = ai.call<{ kind: string; workspace: number }[]>('foundation.excavation');
    expect(trench.filter((e) => e.kind === 'trench')).toMatchObject([{ workspace: 600 }]);
  });

  it(`${N}: „zkontroluj základy, oprav je a dej mi výkaz betonu“`, () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
    const middle = ai.call<Listed>('foundation.list').footings.find((f) => f.wallPlace === 'střední')!;
    ai.call('footing.delete', { footingIds: [middle.id] });
    const issues = () =>
      ai
        .call<{ kind: string; fix?: { command: string; params: object } }[]>('model.check')
        .filter((i) => i.kind.startsWith('footing'));
    const [missing] = issues();
    expect(missing).toMatchObject({ kind: 'footingMissing', fix: { command: 'footing.create' } });
    ai.call(missing!.fix!.command, { ...missing!.fix!.params });
    expect(issues()).toEqual([]);
    // Přísnější mez od statika: pasy jsou mělké všechny, program jen upozorní.
    ai.call('project.setFoundationRules', { depthOuter: 1200, depthInner: 1200 });
    expect(issues().map((i) => i.kind)).toEqual(Array(5).fill('footingShallow'));
    // Betonáž do výkopu: přirážka 3,5 % zvlášť, objem zůstane.
    const typeId = Object.keys(ai.model().footingTypes)[0]!;
    ai.call('footingType.update', { typeId, pour: 'pit' });
    const [scheduleId] = ai.call<string[]>('schedule.create', { source: 'footings', name: 'Výkaz základů' });
    const table = ai.call<{ rows: { kind: string; cells: Record<string, unknown> }[] }>('schedule.table', {
      scheduleId,
    });
    expect(table.rows.at(-1)).toMatchObject({
      kind: 'total',
      cells: { concrete: 29.4, formwork: 24.78, pitExtra: 0.52 },
    });
  });
});

const Z2 = 'navrh-zaklady Z2/AI';

describe(`${Z2}: patky, zídka a rozměry`, () => {
  interface Pads {
    footings: { id: string; shape: string; postId: string | null; concrete: number; bottom: number }[];
  }
  /** Dům na pasech a dva sloupky pergoly v terénu. */
  function pergola() {
    const ai = house();
    const storeyId = Object.keys(ai.model().storeys)[0]!;
    ai.call('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
    const posts = [2850, 6350].map((x) => {
      const at = { x, y: -3215 };
      const [id = ''] = ai.call<string[]>('beam.create', {
        ...{ storeyId, role: 'post', start: { ...at, z: -300 }, end: { ...at, z: 2300 } },
      });
      return id;
    });
    const pads = () => ai.call<Pads>('foundation.list').footings.filter((f) => f.shape === 'pad');
    return { ai, storeyId, posts, pads };
  }

  it(`${Z2}: „dej pod sloupky pergoly patky 600 × 600“`, () => {
    const { ai, posts, pads } = pergola();
    const loose = ai.call<{ posts: { id: string }[] }>('foundation.unsupported').posts;
    expect(loose.map((p) => p.id).sort()).toEqual([...posts].sort());
    const fixes = ai
      .call<{ kind: string; message: string; fix?: { command: string; params: object } }[]>('model.check')
      .filter((i) => i.kind === 'footingMissing');
    expect(fixes).toHaveLength(2);
    for (const f of fixes) ai.call(f.fix!.command, { ...f.fix!.params });
    expect(pads()).toMatchObject([
      { postId: posts[0], concrete: 0.2, bottom: -1100 },
      { postId: posts[1], concrete: 0.2, bottom: -1100 },
    ]);
    ai.call('footing.resize', { footingId: pads()[0]!.id, width: 600, length: 600 });
    expect(pads().map((p) => p.concrete)).toEqual([0.29, 0.29]);
    expect(ai.call<{ posts: unknown[] }>('foundation.unsupported').posts).toEqual([]);
  });

  it(`${Z2}: „pas 400 pod zídku podél plotu do L“ – dva úseky se v rohu spojí samy`, () => {
    const { ai, storeyId } = pergola();
    const at = [vec(-4200, 5200), vec(-4200, -4200), vec(-600, -4200)] as const;
    for (const i of [0, 1] as const)
      ai.call('footing.create', {
        ...{ storeyId, typeId: 'strip-400', bottom: -1100 },
        path: { kind: 'line', start: at[i], end: at[i + 1] },
      });
    const free = ai
      .call<{ footings: { wallId: string | null; shape: string; ends: string[]; top: number }[] }>(
        'foundation.list',
      )
      .footings.filter((f) => f.shape === 'strip' && !f.wallId);
    expect(free).toMatchObject([
      { ends: ['free', 'joined'], top: -300 },
      { ends: ['joined', 'free'], top: -300 },
    ]);
  });

  it(`${Z2}: chybné zadání odpoví, co je špatně`, () => {
    const { ai, storeyId, posts } = pergola();
    const said = (name: string, p: object) => ai.raw(name, p).error?.message;
    expect(said('footing.create', { storeyId })).toMatch(/právě jedno/);
    expect(said('footing.create', { postId: posts[0], typeId: 'strip-400' })).toMatch(/typ patky/);
    const [id = ''] = ai.call<string[]>('footing.create', { postId: posts[0] });
    expect(said('footing.create', { postId: posts[0] })).toMatch(/už základ je/);
    expect(said('footing.update', { footingIds: [id], axis: 'outer' })).toMatch(/jen u pasu/);
    expect(said('footing.setType', { footingIds: [id], typeId: 'strip-400' })).toMatch(/jen typ/);
  });
});

const Z3 = 'navrh-zaklady Z3/AI';

describe(`${Z3}: odskoky a prostupy`, () => {
  interface Along {
    footings: {
      id: string;
      wallPlace: string;
      stripLength: number;
      steps: { id: string; at: number; drop: number }[];
      segments: { from: number; to: number; bottom: number }[];
      openings: { id: string; mark: string; at: number; bottom: number; volume: number }[];
    }[];
    total: { concrete: number };
  }

  it(`${Z3}: „východní pas dej ve svahu po půl metru níž a středním pasem protáhni kanalizaci“`, () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
    const strip = (place: string) =>
      ai.call<Along>('foundation.list').footings.find((f) => f.wallPlace === place)!;
    const footingId = strip('východní').id;
    expect(strip('východní')).toMatchObject({ stripLength: 8830, steps: [], openings: [] });
    const refused = ai.raw('footing.addStep', { footingId, at: 1600, drop: 300 });
    expect(refused.error?.message).toMatch(/Použij 250 nebo 500/);
    for (const at of [1600, 5200]) ai.call('footing.addStep', { footingId, at, drop: 500 });
    expect(strip('východní').segments).toEqual([
      { from: 0, to: 1600, bottom: -1300 },
      { from: 1600, to: 5200, bottom: -1800 },
      { from: 5200, to: 8830, bottom: -2300 },
    ]);
    const middle = strip('střední').id;
    const pipe = { footingId: middle, at: 9600, width: 250, height: 250, bottom: -1150 };
    const [openingId] = ai.call<string[]>('footing.addOpening', { ...pipe, name: 'kanalizace DN 125' });
    expect(strip('střední').openings).toMatchObject([
      { mark: 'PR1', at: 9600, bottom: -1150, volume: 0.0375 },
    ]);
    ai.call('footing.updateOpening', { footingId: middle, openingId, bottom: -1300 });
    const kinds = () => ai.call<{ kind: string }[]>('model.check').map((i) => i.kind);
    expect(kinds()).toContain('footingOpening');
    ai.call('footing.removeOpening', { footingId: middle, openingId });
    const [first] = strip('východní').steps;
    ai.call('footing.updateStep', { footingId, stepId: first!.id, at: 2000 });
    ai.call('footing.removeStep', { footingId, stepId: first!.id });
    expect(strip('východní').segments.map((s) => s.bottom)).toEqual([-1300, -1800]);
  });
});

const Z4 = 'navrh-zaklady Z4/AI';

describe(`${Z4}: výkres základů`, () => {
  interface Notes {
    footings: { id: string; typeId: string; wallPlace: string }[];
  }

  it(`${Z4}: „dej do pasů zemnicí pásek a izolaci, popiš základy a řekni, co je u paty stěny“`, () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', { typeId: 'strip-600-blocks', bottom: -1300 });
    const list = ai.call<Notes>('foundation.list').footings;
    const south = list.find((f) => f.wallPlace === 'jižní')!;
    const [xps] = ai.call<string[]>('material.load', { keys: ['insulation-xps'] });
    ai.call('footingType.update', {
      ...{ typeId: south.typeId, earthStrip: {} },
      cover: [{ materialId: xps, thickness: 120 }],
    });
    const { storeyId } = ai.model().footings[south.id]!;
    const labels = () => ai.call<unknown[]>('label.list', { storeyId, target: 'footing' }).length;
    ai.call('foundation.annotate', { storeyId });
    const count = labels();
    expect(count).toBeGreaterThan(3);
    ai.call('foundation.annotate', { storeyId });
    expect(labels()).toBe(count);
    ai.call('footing.setEarthOutlets', { footingId: south.id, at: [300] });
    const [cut] = ai.call<string[]>('footing.addFoldedSection', { footingId: south.id, at: 2000 });
    ai.call('footing.updateFoldedSection', { footingId: south.id, sectionId: cut, at: 2500 });
    expect(ai.model().footings[south.id]).toMatchObject({ earthOutlets: [300] });
    expect(ai.model().footings[south.id]!.foldedSections).toContainEqual({ id: cut, at: 2500 });
    const [sectionId] = ai.call<string[]>('section.create', {
      points: [vec(3000, 1500), vec(3000, -1500)],
      depth: 500,
    });
    const rows = () =>
      Object.fromEntries(
        ai
          .call<{ rows: { key: string; value: string }[] }>('foundation.detail', { sectionId })
          .rows.map((r) => [r.key, r.value]),
      );
    expect(rows()).toMatchObject({ cover: 'XPS 120', earth: 'FeZn 30 × 4', formwork: '300, 2 × 250' });
    ai.call('footing.setCovered', { footingIds: [south.id], covered: false });
    expect(rows()).not.toHaveProperty('cover');
  });
});

const ZT = 'navrh-zaklady zkosený tvar / AI';

describe(`${ZT}: zkosený pas a patka`, () => {
  interface Shapes {
    footings: { wallPlace: string; concrete: number; parts: Record<string, unknown>[] }[];
    types: { id: string; shape: string; parts: Record<string, unknown>[] }[];
  }

  it(`${ZT}: „dej domu zkosené pasy, nahoře 450, zkosení 300, a přidej zkosenou patku“`, () => {
    const ai = house();
    ai.call('foundation.createUnderWalls', { typeId: 'strip-800-taper', bottom: -1300 });
    const list = () => ai.call<Shapes>('foundation.list');
    const north = () => list().footings.find((f) => f.wallPlace === 'severní')!;
    expect(north().parts[1]).toMatchObject({
      ...{ profile: 'taper', width: 800, topWidth: 400, vertical: 250, taper: 250 },
    });
    const before = north().concrete;
    const type = list().types[0]!;
    ai.call('footingType.update', {
      typeId: type.id,
      parts: [
        type.parts[0],
        { ...type.parts[1], topWidth: { from: 'host', left: 75, right: 75, min: 450 }, taperHeight: 300 },
      ],
    });
    expect(north().parts[1]).toMatchObject({ topWidth: 450, vertical: 200, taper: 300 });
    expect(north().concrete).toBeLessThan(before);
    const sloped = ai
      .call<{ polygons: unknown[]; topPolygons?: unknown[]; volume: number }[]>('foundation.outline')
      .filter((l) => l.topPolygons);
    expect(sloped).toHaveLength(1);

    const [padId = ''] = ai.call<string[]>('footingType.create', { from: 'pad-500', name: 'Patka zkosená' });
    const pad = list().types.find((t) => t.id === padId)!;
    ai.call('footingType.update', {
      typeId: padId,
      parts: [
        {
          ...{ ...pad.parts[0], profile: 'taper', height: 600, taperHeight: 300 },
          ...{ width: { fixed: 800 }, topWidth: { fixed: 400 } },
        },
      ],
    });
    const [storeyId] = Object.keys(ai.model().storeys);
    ai.call('footing.create', {
      ...{ storeyId, typeId: padId, at: vec(-3000, -3000), top: { at: 'level', offset: -300 } },
    });
    // 0,8² × 0,3 + 0,3 / 3 × (0,64 + 0,16 + 0,32) = 0,304 m³.
    expect(list().footings.at(-1)).toMatchObject({
      concrete: 0.3,
      parts: [{ profile: 'taper', topWidth: 400, topLength: 400, vertical: 300, taper: 300 }],
    });
    const wrong = ai.raw('footingType.update', {
      typeId: padId,
      parts: [{ ...list().types.find((t) => t.id === padId)!.parts[0], taperHeight: 700 }],
    });
    expect(wrong.error?.message).toMatch(/Zkosení 700 mm je vyšší než část/);
  });
});
