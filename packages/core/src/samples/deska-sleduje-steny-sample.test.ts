// Ukázka „deska sleduje stěny“ (DS1a) a ukázkový dům: vazby hran založené dotykem drží (návrh 3.2).
import { describe, expect, it } from 'vitest';
import { Editor } from '../commands/editor.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { slabArea } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { allWalls } from '../wall/queries.ts';
import { buildSample, findSample } from './index.ts';
import { isStructural } from '../slab/types.ts';

const linkedEdges = (m: ReturnType<typeof buildSample>) =>
  allSlabs(m).map((s) => (s.edges ?? []).filter((e) => e.link).length);

describe('navrh-deska-sleduje-steny / ukázka deska-sleduje-steny', () => {
  it('navrh-deska-sleduje-steny / ukázka: podlaha, strop i terasa jdou s posunutou pravou stěnou', () => {
    const newId = sequentialIds();
    const m = buildSample(findSample('deska-sleduje-steny')!, newId);
    expect(linkedEdges(m)).toEqual([4, 4, 1]);
    const e = new Editor(m, { registry: createCoreRegistry(), newId });
    const right = allWalls(m).find((w) => w.path.start.x === 6000 && w.path.end.x === 6000)!;
    const before = allSlabs(m).map(slabArea);
    const r = e.execute('wall.move', { wallIds: [right.id], vector: vec(1000, 0) });
    expect(r.ok).toBe(true);
    const after = allSlabs(e.model).map(slabArea);
    expect(after.map((a, i) => Math.round((a - before[i]!) / 1e4) / 100)).toEqual([4, 4.6, -3]);
  });

  it('navrh-deska-sleduje-steny / ukázka deska-ovladani-hran: podlaha má čtyři navázané hrany, obvod jde z pravého prostoru', () => {
    const newId = sequentialIds();
    const m = buildSample(findSample('deska-ovladani-hran')!, newId);
    expect(linkedEdges(m)).toEqual([4]);
    const e = new Editor(m, { registry: createCoreRegistry(), newId });
    const [first] = allWalls(m);
    const r = e.execute('slab.create', {
      storeyId: allWalls(m)[0]!.storeyId,
      typeId: Object.values(m.slabTypes).find((t) => t.name === 'ŽB strop 250')!.id,
      walls: { loopOf: first!.id, point: vec(6000, 100), reference: 'core' },
    });
    expect(r.ok).toBe(true);
    expect(linkedEdges(e.model)).toEqual([4, 4]);
  });

  it('hlášení uživatele 2026-12-09: příčka ve scéně deska-ovladani-hran se s posunutou horní stěnou prodlouží', () => {
    const newId = sequentialIds();
    const m = buildSample(findSample('deska-ovladani-hran')!, newId);
    const e = new Editor(m, { registry: createCoreRegistry(), newId });
    const top = allWalls(m).find((w) => w.path.start.y === 4000 && w.path.end.y === 4000)!;
    const partition = allWalls(m).find((w) => w.path.start.x === 4500 && w.path.end.x === 4500)!;
    expect(e.execute('wall.move', { wallIds: [top.id], vector: vec(0, 1000) }).ok).toBe(true);
    const moved = allWalls(e.model).find((w) => w.id === partition.id)!;
    expect(Math.max(moved.path.start.y, moved.path.end.y)).toBe(5000);
  });

  it('navrh-deska-sleduje-steny / ukázkový dům: nosné desky pod obvodovými stěnami mají hrany navázané', () => {
    const m = buildSample(findSample('dum')!, sequentialIds());
    const structure = allSlabs(m).filter((s) => !s.link && isStructural(s));
    expect(structure.length).toBeGreaterThan(0);
    for (const s of structure) expect((s.edges ?? []).some((e) => e.link)).toBe(true);
  });
});
