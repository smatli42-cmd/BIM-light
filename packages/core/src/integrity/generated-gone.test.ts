// Revize 2026-12-24: co zbylo viset na dílech, které smazal generátor (vikýř, krov) nebo přenos skupiny.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import type { Beam } from '../beam/types.ts';
import { pathLength } from '../geometry/index.ts';
import type { Wall } from '../wall/types.ts';
import { checkIntegrity } from './check.ts';

const P = 'revize 2026-12-24 / RD-12';

function gable(f: Fixture): Id {
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: Object.keys(f.model.roofTypes)[0],
    rect: { a: vec(0, 0), b: vec(10000, 8000) },
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  });
  return roofId as Id;
}

const problems = (f: Fixture) => checkIntegrity(f.model, { errorsOnly: true }).map((i) => i.message);

describe(`${P}: díly smazané generátorem`, () => {
  it(`${P}: kóta čela vikýře zanikne se smazaným vikýřem`, () => {
    const f = fixture();
    const [dormer] = f.run('dormer.create', { roofId: gable(f), edge: 0, along: 5000, eaveDistance: 600 });
    const front = Object.values(f.model.elements).find((e) => e.generator?.key === 'front')?.id;
    f.run('dimension.create', { kind: 'length', ref: { wallId: front, face: 'ref' }, viewId: f.viewId });
    f.run('dormer.delete', { dormerIds: [dormer] });
    expect(problems(f)).toEqual([]);
    expect(Object.keys(f.model.dimensions)).toEqual([]);
  });

  it(`${P}: kleština mezi krokvemi generátoru: zaniklá krokev zruší umístění, posunutá ho přepočítá`, () => {
    const f = fixture();
    const roofId = gable(f);
    f.run('roofFrame.create', { roofId, collars: false });
    const rafters = Object.values(f.model.elements).filter(
      (e): e is Beam => e.category === 'beam' && e.role === 'rafter',
    );
    const last = Math.max(...rafters.map((r) => r.start.x));
    const pair = rafters.filter((r) => Math.abs(r.start.x - last) < 1);
    expect(pair).toHaveLength(2);
    const ids = f.run('beam.collarPair', { rafterIds: pair.map((r) => r.id), z: 2600 });
    f.run('roofFrame.update', { roofId, spacing: 1700 });
    expect(problems(f)).toEqual([]);
    for (const id of ids) {
      const b = f.model.elements[id] as Beam;
      const place = b.place?.kind === 'collar' ? b.place.rafterIds : [];
      for (const r of place) expect(f.model.elements[r]).toBeDefined();
    }
  });
});

describe('revize 2026-12-24 / RD-15: rozdělený díl vikýře', () => {
  it('RD-15: vybouraný úsek nadezdívky čela je samostatná stěna, díl generátoru zůstane jeden a zamčený', () => {
    const f = fixture();
    f.run('dormer.create', { roofId: gable(f), edge: 0, along: 5000, eaveDistance: 600, width: 4000 });
    const front = Object.values(f.model.elements).find((e) => e.generator?.key === 'front') as Wall;
    if (front.path.kind !== 'line') throw new Error('čelo je přímé');
    const { start, end } = front.path;
    const at = (t: number) => vec(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t);
    f.run('wall.demolishPart', { wallId: front.id, from: at(0.05), to: start });
    expect(problems(f)).toEqual([]);
    const own = Object.values(f.model.elements).filter((e) => e.generator?.key === 'front');
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({ id: front.id, generator: { locked: true } });
    expect(pathLength((own[0] as Wall).path)).toBeLessThan(pathLength(front.path));
  });
});
