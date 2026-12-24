// Rozhodnutí z revize 24. 12. 2026 o trámech: bod 21 (ručně upravený trám jede se střechou), bod 22 / RD-85 (pozednice
// v kopii podlaží drží zkopírované zdi) a bod 23 / RD-61 (zakončení nesmí odříznout celý trám).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { beamProject } from '../testing/beam-fixture.ts';
import { fixture } from '../testing/fixture.ts';
import { allBeams } from './queries.ts';
import type { Beam } from './types.ts';

function framed() {
  const f = fixture();
  const typeId = Object.keys(f.model.roofTypes)[0];
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId, shape: 'gable', slope: 40, overhang: 400 },
    rect: { a: vec(0, 0), b: vec(8000, 6000) },
  });
  f.run('roofFrame.create', { roofId, collars: false });
  const manual = allBeams(f.model).filter((b) => b.role === 'rafter')[3]!.id;
  f.run('beam.move', { beamIds: [manual], vector: vec(200, 0) });
  const at = () => f.model.elements[manual] as Beam;
  const centre = (b: Beam) => ({ x: (b.start.x + b.end.x) / 2, y: (b.start.y + b.end.y) / 2 });
  return { f, roofId, manual, at, centre };
}

describe('revize 12-24 bod 21: ručně upravený trám jede se svou střechou', () => {
  it.each([
    ['selection.move', { vector: { x: 3000, y: 500, z: 250 } }, [3000, 500, 250]],
    ['roof.move', { vector: vec(3000, 500) }, [3000, 500, 0]],
  ])('bod 21: %s posune i zamčenou krokev a nechá ji ruční', (name, params, [dx = 0, dy = 0, dz = 0]) => {
    const { f, roofId, at } = framed();
    const was = at();
    f.run(name, { roofIds: [roofId], ...params });
    for (const end of ['start', 'end'] as const) {
      expect(at()[end].x).toBeCloseTo(was[end].x + dx, 3);
      expect(at()[end].y).toBeCloseTo(was[end].y + dy, 3);
      expect(at()[end].z).toBeCloseTo(was[end].z + dz, 3);
    }
    expect(at().generator).toEqual(was.generator);
    f.editor.undo();
    expect(at()).toEqual(was);
  });

  it('bod 21: vybraná střecha i trám se neposunou dvakrát; otočení střechy trám otočí', () => {
    const { f, roofId, manual, at, centre } = framed();
    const was = at();
    f.run('selection.move', { roofIds: [roofId], beamIds: [manual], vector: vec(1000, 0) });
    expect(at().start.x).toBeCloseTo(was.start.x + 1000, 3);
    const c = centre(at());
    f.run('selection.transform', { roofIds: [roofId], rotate: { center: vec(0, 0), angleDeg: 90 } });
    expect(centre(at()).x).toBeCloseTo(-c.y, 3);
    expect(centre(at()).y).toBeCloseTo(c.x, 3);
  });
});

describe('revize 12-24 RD-85: pozednice v kopii podlaží drží zkopírované zdi', () => {
  it('RD-85: kopie pozednice má umístění na kopii zdi a sleduje ji', () => {
    const f = fixture();
    const wall = f.line(vec(0, 0), vec(6000, 0));
    const [plate = ''] = f.run('beam.onWall', { wallIds: [wall], align: 'outer' });
    const made = new Set(f.run('storey.duplicate', { storeyId: f.storeyId }) as Id[]);
    const copy = () => allBeams(f.model).find((b) => made.has(b.id))!;
    const place = copy().place;
    expect(place?.kind === 'wall' && made.has(place.wallId)).toBe(true);
    const original = f.model.elements[plate] as Beam;
    expect([copy().start, copy().end]).toEqual([original.start, original.end]);
    if (place?.kind !== 'wall') return;
    f.run('wall.move', { wallIds: [place.wallId], vector: vec(0, 700) });
    expect(copy().start.y).toBeCloseTo(original.start.y + 700, 3);
    expect(f.model.elements[plate]).toEqual(original);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});

describe('revize 12-24 RD-61: zakončení, které by odřízlo celý trám', () => {
  function post() {
    const p = beamProject();
    const [slab = ''] = p.run('slab.create', {
      ...{ storeyId: p.storeyId, typeId: Object.keys(p.ed.model.slabTypes)[0] },
      rect: { a: vec(-3000, -3000), b: vec(3000, 3000) },
    });
    const id = p.beam({ role: 'post', start: { x: 0, y: 0, z: 500 }, end: { x: 0, y: 0, z: 2500 } });
    return { ...p, slab, id };
  }

  it('RD-61: horní konec k desce pod sloupkem se odmítne s hláškou, dolní konec projde', () => {
    const { ed, slab, id, get } = post();
    const cut = { kind: 'element', elementId: slab };
    const was = get(id);
    const r = ed.execute('beam.update', { beamIds: [id], endCut: cut });
    expect(!r.ok && r.error.message).toMatch(/odřízlo celý trám/);
    expect(get(id)).toBe(was);
    expect(ed.execute('beam.update', { beamIds: [id], startCut: cut }).ok).toBe(true);
  });

  it('RD-61: totéž při založení trámu', () => {
    const { ed, slab, storeyId } = post();
    const axis = { role: 'post', start: { x: 0, y: 0, z: 500 }, end: { x: 0, y: 0, z: 2500 } };
    const r = ed.execute('beam.create', { storeyId, ...axis, endCut: { kind: 'element', elementId: slab } });
    expect(!r.ok && r.error.message).toMatch(/odřízlo celý trám/);
  });
});
