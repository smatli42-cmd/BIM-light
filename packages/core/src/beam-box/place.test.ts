// Kaslík na trám tam, kde není obyčejný rovný podhled, a jeho kopie (navrh-rovny-podhled.md): pod šikminou, bez podhledu,
// nad podhledem, po smazání trámu a v kopii podlaží.
import { describe, expect, it } from 'vitest';
import { roomHeights } from '../ceiling/zones.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { modelIntegrity } from '../queries/integrity.ts';
import { buildSample } from '../samples/index.ts';
import { BEAM_BOX_SCENE } from '../samples/scenes-kaslik.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { ghostEdges } from './ghost.ts';
import { boxEdges } from './outline.ts';
import { solvedBox, solvedBoxes } from './solve.ts';

const P = 'navrh-rovny-podhled';
const bottom = (f: { model: Fixture['model'] }, id: string) => solvedBox(f.model, id)?.bottom ?? NaN;

function room(f: Fixture) {
  f.run('wall.rectangle', {
    ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(6000, 4000) },
  });
  return f.run('room.create', { storeyId: f.storeyId, point: vec(1500, 2000) })[0] ?? '';
}
function beam(f: Fixture, z: number) {
  const [typeId = ''] = f.run('beamType.create', { name: `T ${z}`, width: 150, height: 200 });
  const at = { storeyId: f.storeyId, role: 'beam', typeId, vAlign: 'bottom' };
  return f.run('beam.create', { ...at, start: { x: 3000, y: 0, z }, end: { x: 3000, y: 4000, z } })[0] ?? '';
}

function sample() {
  const newId = sequentialIds();
  const e = new Editor(buildSample(BEAM_BOX_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${JSON.stringify(r)}`);
    return r.created;
  };
  return { e, run, storeyId: Object.keys(e.model.storeys)[0] ?? '' };
}

describe(`${P} / kaslík podle osy`, () => {
  it('pod šikminou se hloubka měří od ní v místě kaslíku, ne od počátku výkresu', () => {
    const { e, run, storeyId } = sample();
    run('beamBox.delete', { beamBoxIds: Object.keys(e.model.beamBoxes) });
    const [id = ''] = run('beamBox.create', {
      ...{ storeyId, width: 100, depth: 100 },
      ...{ start: { x: 1500, y: 700 }, end: { x: 4500, y: 700 } },
    });
    const s = solvedBox(e.model, id);
    const slope = s?.spans.flatMap((p) => [p.left.surface, p.right.surface]).find((x) => x?.kind === 'slope');
    const plane = slope?.plane;
    const at = (plane?.a ?? 0) * 3000 + (plane?.b ?? 0) * 700 + (plane?.c ?? 0);
    expect(at).toBeGreaterThan(2000);
    expect(s?.bottom).toBeCloseTo(at - 100, 2);
  });
});

describe(`${P} / trám zmizí, kaslík zůstane na svém místě`, () => {
  it.each([
    ['pod podhledem', true],
    ['bez podhledu', false],
  ])('%s', (_name, ceiling) => {
    const f = fixture();
    const roomId = room(f);
    if (ceiling) f.run('ceiling.create', { roomId, clearHeight: 2600 });
    const beamId = beam(f, 2500);
    const [id = ''] = f.run('beamBox.create', { beamIds: [beamId] });
    const was = bottom(f, id);
    f.run('selection.delete', { beamIds: [beamId] });
    expect(f.model.beamBoxes[id]?.host.kind).toBe('axis');
    expect(bottom(f, id)).toBeCloseTo(was, 1);
  });
});

describe(`${P} 7 / trám schovaný nad podhledem`, () => {
  it('místnost má výšku podhledu, kaslík ji nezmění', () => {
    const f = fixture();
    const roomId = room(f);
    f.run('ceiling.create', { roomId, clearHeight: 2600 });
    const heights = () => {
      const r = f.model.rooms[roomId];
      return r && roomHeights(f.model, r);
    };
    const beamIds = [beam(f, 2720)];
    const before = heights();
    f.run('beamBox.create', { beamIds });
    expect(heights()?.zones).toEqual(before?.zones);
  });
});

describe(`${P} / kopie kaslíku`, () => {
  const beamsOf = (ids: readonly string[], m: Fixture['model']) =>
    ids.flatMap((id) => {
      const h = m.beamBoxes[id]?.host;
      return h?.kind === 'beams' ? h.beamIds : [];
    });

  it('kopie podlaží má vlastní kaslíky na vlastních trámech', () => {
    const { e, run, storeyId } = sample();
    const old = Object.keys(e.model.beamBoxes);
    run('storey.duplicate', { storeyId });
    const fresh = Object.keys(e.model.beamBoxes).filter((id) => !old.includes(id));
    expect(fresh).toHaveLength(old.length);
    const [was, now] = [beamsOf(old, e.model), beamsOf(fresh, e.model)];
    expect(now).toHaveLength(was.length);
    expect(now.filter((id) => was.includes(id))).toEqual([]);
    for (const id of now) expect(e.model.elements[id]?.storeyId).not.toBe(storeyId);
    expect(modelIntegrity.run(e.model, {}).issues).toEqual([]);
  });

  it('zkopírovaný trám i s kaslíkem: kopie kaslíku drží kopii trámu', () => {
    const { e, run } = sample();
    const box = Object.values(e.model.beamBoxes).find(
      (b) => b.host.kind === 'beams' && b.host.beamIds.length > 1,
    );
    if (box?.host.kind !== 'beams') throw new Error('chybí kaslík na třech trámech');
    const created = run('selection.copy', {
      ...{ beamIds: box.host.beamIds, beamBoxIds: [box.id], vector: { x: 0, y: 900, z: 0 } },
    });
    const copy = created.filter((id) => e.model.beamBoxes[id]);
    expect(copy).toHaveLength(1);
    const now = beamsOf(copy, e.model);
    expect(now).toHaveLength(3);
    expect(now.every((id) => created.includes(id))).toBe(true);
  });
});

describe(`${P} / náhled nástroje`, () => {
  it('ukáže hrany, které kaslík po založení má, a model nezmění', () => {
    const { e, run } = sample();
    const [first] = solvedBoxes(e.model);
    if (first?.box.host.kind !== 'beams') throw new Error('chybí kaslík na trámu');
    const { host, storeyId, status } = first.box;
    const edges = boxEdges(first);
    run('beamBox.delete', { beamBoxIds: [first.box.id] });
    const m = e.model;
    const flat = (l: readonly (readonly { x: number; y: number }[])[]) => l.flat().flatMap((p) => [p.x, p.y]);
    const ghost = flat(ghostEdges(m, { storeyId, status, host }));
    expect(ghost).toHaveLength(flat(edges).length);
    flat(edges).forEach((v, i) => expect(ghost[i]).toBeCloseTo(v, 1));
    expect(e.model).toBe(m);
  });
});
