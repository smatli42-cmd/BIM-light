// Odmítnutí špatných vstupů, opakované prvky ve výběru a mezní tvary v příkazech (revize testů 2026-12-29).
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { vec } from '../geometry/index.ts';
import { railingGeometry } from '../railing/geometry.ts';
import { fixture, room } from '../testing/fixture.ts';
import { allWalls } from '../wall/queries.ts';

const Z = 'základy 6';
type F = ReturnType<typeof fixture>;

/** Příkaz se odmítne a model zůstane tentýž; vrací hlášku. */
function refused(f: F, name: string, params: unknown): string {
  const before = f.model;
  const r = f.editor.execute(name, params);
  expect(f.model).toBe(before);
  if (r.ok) throw new Error(`${name} prošel`);
  return r.error.message;
}

describe(`${Z}: prvek uvedený ve výběru dvakrát platí jednou`, () => {
  it.each(['wall.copy', 'selection.copy'])('%s ho nezkopíruje dvakrát přes sebe', (name) => {
    const f = fixture();
    const [a = ''] = room(f);
    const vector = { x: 0, y: 9000 };
    const how = name === 'wall.copy' ? { transforms: [{ kind: 'translate', vector }] } : { vector };
    f.run(name, { wallIds: [a, a], ...how });
    expect(allWalls(f.model)).toHaveLength(5);
  });

  it('úhlovou kótu stěny samé se sebou odmítne', () => {
    const f = fixture();
    const [a = ''] = room(f);
    refused(f, 'dimension.create', { kind: 'angular', wallIds: [a, a] });
  });
});

describe('pravidla-interakce / stěny: oblouk mimo rozumné meze', () => {
  const arc = (f: F, d: number, more = {}) => ({
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    path: { kind: 'arc', start: vec(0, 0), end: vec(0, d), bulge: 1 },
    ...more,
  });

  it('oblouk delší než 1 km se odmítne dřív, než zastaví kreslení', () => {
    const f = fixture();
    expect(refused(f, 'wall.create', arc(f, 100_000_000))).toContain('1 km');
    expect(f.editor.execute('wall.create', arc(f, 500_000)).ok).toBe(true);
  });

  it('lichoběžník oblouku se odmítne, přímé stěny ne', () => {
    const f = fixture();
    expect(refused(f, 'wall.create', arc(f, 5000, { thicknessStart: 200 }))).toContain('jen přímá');
    const path = { kind: 'line', start: vec(0, 0), end: vec(5000, 0) };
    expect(f.editor.execute('wall.create', arc(f, 0, { path, thicknessStart: 200 })).ok).toBe(true);
  });

  it('odsazení oblouku přes jeho střed se odmítne', () => {
    const f = fixture();
    const [id = ''] = f.run('wall.create', arc(f, 4000));
    const both = [3000, -3000].map((distance) => f.editor.execute('wall.offset', { wallId: id, distance }));
    const messages = both.flatMap((r) => (r.ok ? [] : [r.error.message]));
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('menší poloměr');
  });
});

describe(`${Z}: řady a pole`, () => {
  it('pole dokola bez otáčení leží na kružnici kolem středu', () => {
    const f = fixture();
    const id = f.line(vec(4000, 0), vec(5000, 0));
    const polar = { center: vec(1000, 0), count: 3, rotate: false };
    f.run('selection.copyArray', { wallIds: [id], polar });
    const starts = allWalls(f.model).map((w) => [w.path.start.x, w.path.start.y].map(Math.round));
    // Střed výběru (4500, 0) je 3500 od středu pole; každá kopie o čtvrt kruhu dál, směr stejný.
    const want = [
      [4000, 0],
      [500, 3500],
      [-3000, 0],
      [500, -3500],
    ];
    expect(starts).toEqual(want);
  });

  it('mřížka 1 × 3 dá dvě kopie, originál se nezdvojí', () => {
    const f = fixture();
    const id = f.line(vec(0, 0), vec(1000, 0));
    f.run('selection.copyArray', { wallIds: [id], grid: { rows: 1, columns: 3, dx: 2000, dy: 500 } });
    expect(allWalls(f.model).map((w) => Math.round(w.path.start.x))).toEqual([0, 2000, 4000]);
  });
});

describe(`${Z}: neúplné a zakázané zadání`, () => {
  it('okno: rozměr určuje typ, napojení ostění bez hodnot nic neudělá', () => {
    const f = fixture();
    const [a = ''] = room(f);
    const [o = ''] = f.run('window.place', { wallId: a, template: 'okno-1k', offset: 1000 });
    const { width, height } = must(f.model.openings[o]);
    expect(refused(f, 'opening.update', { openingIds: [o], width: width + 100 })).toContain('určuje typ');
    expect(refused(f, 'opening.update', { openingIds: [o], height: height + 100 })).toContain('určuje typ');
    expect(refused(f, 'opening.setReveal', { openingIds: [o] })).toContain('Zadej napojení');
  });

  it('spojit stěny jde jen v uzlu dvou stěn', () => {
    const f = fixture();
    const free = f.line(vec(0, 0), vec(4000, 0));
    expect(refused(f, 'wall.deleteNode', { wallId: free, end: 'end' })).toContain('dvě stěny');
    // Roh tří stěn, dvě napojené na konec té, která se slučuje.
    const at = { storeyId: f.storeyId, typeId: f.type('Zdivo 300') };
    const start = vec(4000, 0);
    for (const end of [vec(8000, 0), vec(4000, 4000)])
      f.run('wall.create', {
        ...at,
        path: { kind: 'line', start, end },
        connections: [{ end: 'start', wallId: free, at: 'ATEND' }],
      });
    expect(refused(f, 'wall.deleteNode', { wallId: free, end: 'end' })).toContain('dvě stěny');
  });

  it('hranice kontrol střešních oken mimo rozsah', () => {
    const f = fixture();
    for (const bad of [{ gap: -1 }, { gap: 2001 }, { sillMin: 3001 }, { headMin: -1 }])
      expect(refused(f, 'project.setRoofWindowRules', bad)).toContain('mimo rozsah');
  });

  it('razítko uvnitř místnosti odkazovou čáru nedostane, venku ano', () => {
    const f = fixture();
    room(f);
    const [r = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(1500, 1500) });
    f.run('room.update', { roomId: r, stampAt: vec(1000, 1000) });
    expect(must(f.model.rooms[r]).tagLeader).toBeUndefined();
    f.run('room.update', { roomId: r, stampAt: vec(-3000, 1000) });
    expect(must(f.model.rooms[r]).tagLeader).toBeDefined();
  });
});

describe(`${Z}: navázané prvky`, () => {
  it.each(['ATSTART', 'ATPATH'])('základy 24: po spojení dvou stěn drží třetí (%s) v místě uzlu', (at) => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(4000, 0));
    const b = f.line(vec(4000, 0), vec(8000, 0), { autoConnect: true });
    const third = f.line(vec(4000, 0), vec(4000, 4000), { connections: [{ end: 'start', wallId: b, at }] });
    f.run('wall.deleteNode', { wallId: a, end: 'end' });
    const links = Object.values(f.model.relations).filter((r) => r.kind === 'wall-connection');
    expect(links).toHaveLength(1);
    // Uzel leží uprostřed sloučené stěny, konce (0 a 8 m) jsou jinde.
    const c = must(links[0]);
    const [own, other] = c.relating.wallId === third ? [c.relating, c.related] : [c.related, c.relating];
    expect([own.at, other]).toEqual(['ATSTART', { wallId: a, at: 'ATPATH' }]);
  });

  it('podlaží zvednuté se stojícími prvky nechá zábradlí ve stejné výšce', () => {
    const f = fixture();
    const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 2500, height: 3000 });
    const points = [vec(0, 0), vec(3000, 0)];
    const [id = ''] = f.run('railing.create', { storeyId: up, segments: [{ kind: 'free', points }] });
    const z = () => {
      const g = railingGeometry(f.model, must(f.model.railings[id]));
      if (typeof g === 'string') throw new Error(g);
      return Math.round(must(g.parts.rail[0]).z);
    };
    const before = z();
    f.run('storey.update', { storeyId: up, elevation: 2700, keepElements: true });
    expect(must(f.model.storeys[up]).elevation).toBe(2700);
    expect(z()).toBe(before);
    f.run('storey.update', { storeyId: up, elevation: 2900 });
    expect(z()).toBe(before + 200);
  });

  it('nový vikýř vrátí všechny vzniklé prvky i svůj otvor', () => {
    const f = fixture();
    const typeId = must(Object.values(f.model.roofTypes).find((t) => t.name.startsWith('Šikmá'))).id;
    const rect = { a: vec(0, 0), b: vec(10000, 8000) };
    const roof = { storeyId: f.storeyId, typeId, rect, shape: 'gable', slope: 45, refOffset: 800 };
    const [roofId = ''] = f.run('roof.create', roof);
    const before = f.model;
    const made = f.run('dormer.create', { roofId, edge: 0, along: 5000, width: 2400 });
    const fresh = (k: 'elements' | 'slabOpenings') => Object.keys(f.model[k]).filter((id) => !before[k][id]);
    expect(fresh('slabOpenings')).toHaveLength(1);
    expect(made).toEqual(expect.arrayContaining([...fresh('elements'), ...fresh('slabOpenings')]));
  });
});
