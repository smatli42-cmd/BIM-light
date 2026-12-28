// Revize 28-2 a kolo 8 (K8-1): kóta k hraně desky, otvoru v desce nebo 2D kresby drží svou hranu i po změně obrysu.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { getSlab } from '../slab/queries.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { dimensionLine } from './align.ts';
import { facePath, measureDimension } from './measure.ts';
import type { LinearDimension } from './types.ts';

const RECT = [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(0, 3000)];
const slab = (f: Fixture, outline: Vec2[] = RECT) => {
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')!.id;
  return f.run('slab.create', { storeyId: f.storeyId, typeId, outline })[0] as Id;
};
/** Číslo hrany z bodu `a` do bodu `b`. */
const edgeAt = (o: readonly Vec2[], a: Vec2, b: Vec2) =>
  o.findIndex((p, i) => {
    const q = o[(i + 1) % o.length] as Vec2;
    return Math.hypot(p.x - a.x, p.y - a.y) < 1 && Math.hypot(q.x - b.x, q.y - b.y) < 1;
  });
const dimOf = (f: Fixture, id: Id) => f.model.dimensions[id] as LinearDimension;
const value = (f: Fixture, id: Id) => Math.round(measureDimension(f.model, dimOf(f, id)));
const line = (f: Fixture, id: Id) => Math.round(dimensionLine(f.model, dimOf(f, id))?.c ?? NaN);

/** Kóta mezi levou a pravou hranou, kótovací čára v y = −800. */
function widthDim(f: Fixture, ownerId: Id, o: readonly Vec2[], outline = 'slab') {
  const ref = (edge: number) => ({ outline, ownerId, edge });
  const refs = [ref(edgeAt(o, vec(0, 3000), vec(0, 0))), ref(edgeAt(o, vec(4000, 0), vec(4000, 3000)))];
  const [id = ''] = f.run('dimension.create', { kind: 'linear', refs, viewId: f.viewId });
  f.run('dimension.place', { dimensionIds: [id], point: vec(1000, -800) });
  return id;
}

describe('revize 28-2: kóta k hraně obrysu po jeho přečíslování', () => {
  it('revize 28-2: obrys zadaný od jiného bodu – kóta měří dál tytéž hrany a čára stojí', () => {
    const f = fixture();
    const s = slab(f);
    const d = widthDim(f, s, getSlab(f.model, s).outline);
    expect([value(f, d), line(f, d)]).toEqual([4000, -800]);
    f.run('slab.setOutline', { slabId: s, outline: [...RECT.slice(1), RECT[0]] });
    expect([value(f, d), line(f, d)]).toEqual([4000, -800]);
  });

  it('revize 28-2: přidaný bod obrysu – kóta zůstane na svých hranách; po odebrání také', () => {
    const f = fixture();
    const s = slab(f);
    const d = widthDim(f, s, getSlab(f.model, s).outline);
    const more = [vec(0, 0), vec(1000, 0), vec(1000, 500), vec(2000, 500), vec(2000, 0), ...RECT.slice(1)];
    f.run('slab.setOutline', { slabId: s, outline: more });
    expect([value(f, d), line(f, d)]).toEqual([4000, -800]);
    f.run('slab.setOutline', { slabId: s, outline: RECT });
    expect([value(f, d), line(f, d)]).toEqual([4000, -800]);
  });

  it('revize 28-2: posunutý roh a posunutá deska čísla hran drží', () => {
    const f = fixture();
    const s = slab(f, [vec(0, 0), vec(4000, 0), vec(4000, 3000), vec(2000, 4000), vec(0, 3000)]);
    const d = widthDim(f, s, getSlab(f.model, s).outline);
    const top = getSlab(f.model, s).outline.findIndex((p) => p.y === 4000);
    f.run('slab.moveVertex', { slabId: s, index: top, point: vec(2500, 5000) });
    expect(value(f, d)).toBe(4000);
    f.run('slab.move', { slabIds: [s], vector: vec(4000, 0) });
    expect(value(f, d)).toBe(4000);
  });

  it('revize 28-2: zmizelá hrana smaže kótu s upozorněním', () => {
    const f = fixture();
    const s = slab(f);
    const d = widthDim(f, s, getSlab(f.model, s).outline);
    const r = f.editor.execute('slab.setOutline', {
      slabId: s,
      outline: [vec(0, 0), vec(4500, 0), vec(4600, 1500), vec(4500, 3000), vec(0, 3000)],
    });
    expect(r.ok && r.notes?.join()).toContain('Kóta zanikla');
    expect(f.model.dimensions[d]).toBeUndefined();
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 28-2: otvor v desce s novým obrysem', () => {
    const f = fixture();
    const s = slab(f, [vec(-1000, -1000), vec(6000, -1000), vec(6000, 5000), vec(-1000, 5000)]);
    const [o = ''] = f.run('slabOpening.create', { storeyId: f.storeyId, slabIds: [s], outline: RECT });
    const d = widthDim(f, o, f.model.slabOpenings[o]!.outline, 'slabOpening');
    f.run('slabOpening.setOutline', {
      openingId: o,
      outline: [vec(1000, 0), vec(1000, 500), ...RECT.slice(1), RECT[0]],
    });
    expect([value(f, d), line(f, d)]).toEqual([4000, -800]);
  });

  it('revize 28-2: 2D kresba – bod vložený do řetězové čáry nepřehodí kótu na jiný úsek', () => {
    const f = fixture();
    const path = (points: Vec2[]) => ({
      kind: 'polyline',
      path: { points, bulges: points.map(() => 0), closed: true },
    });
    const [p = ''] = f.run('draft.create', { storeyId: f.storeyId, shape: path(RECT) });
    const d = widthDim(f, p, RECT, 'draft');
    f.run('draft.update', { draftIds: [p], shape: path([vec(0, 0), vec(2000, 500), ...RECT.slice(1)]) });
    expect([value(f, d), line(f, d)]).toEqual([4000, -800]);
  });

  it.each([true, false])(
    'revize 28-2: zrcadlená deska (kopie %s) – kóta stěna–hrana drží svou hranu',
    (copy) => {
      const f = fixture();
      const s = slab(f, [vec(0, 0), vec(4000, 0), vec(5000, 3000), vec(0, 3000)]);
      const o = getSlab(f.model, s).outline;
      const ref = (edge: number) => ({ outline: 'slab', ownerId: s, edge });
      const refs = [
        ref(edgeAt(o, vec(0, 0), vec(4000, 0))),
        { outline: 'slab', ownerId: s, vertex: o.findIndex((q) => q.x === 5000) },
      ];
      const [d = ''] = f.run('dimension.create', { kind: 'linear', refs, viewId: f.viewId });
      const made = f.run('selection.transform', {
        slabIds: [s],
        dimensionIds: [d],
        mirror: { a: vec(10000, 0), b: vec(10000, 1000) },
        copy,
      });
      const id = copy ? made.find((x) => f.model.dimensions[x])! : d;
      expect(value(f, id)).toBe(3000);
      const mid = facePath(f.model, dimOf(f, id).refs[0]);
      expect([mid.start.y, mid.end.y].map(Math.round)).toEqual([0, 0]);
      const corner = facePath(f.model, dimOf(f, id).refs[1]);
      expect((corner.start.x + corner.end.x) / 2).toBeCloseTo(15000, 3);
    },
  );
});

describe('kolo 8 K8-1: kóta k hraně desky vázané na stěny', () => {
  it('kolo 8 K8-1: rozdělení, rozjetí a sloučení stěny kótu na jinou hranu nepřehodí', () => {
    const f = fixture();
    const walls = f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(4000, 3000),
    });
    const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')!.id;
    const [s = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, walls: { wallIds: walls } });
    const o = getSlab(f.model, s).outline;
    const xs = o.map((p) => p.x);
    const side = (x: number) =>
      o.findIndex((p, i) => Math.abs(p.x - x) < 1 && Math.abs(o[(i + 1) % o.length]!.x - x) < 1);
    const refs = [side(Math.min(...xs)), side(Math.max(...xs))].map((edge) => ({
      outline: 'slab',
      ownerId: s,
      edge,
    }));
    const [d = ''] = f.run('dimension.create', { kind: 'linear', refs, viewId: f.viewId });
    const width = value(f, d);
    expect(width).toBeGreaterThan(3000);
    const bottom = walls.find((w) => {
      const p = f.wall(w).path;
      return Math.max(p.start.y, p.end.y) < 500;
    })!;
    const [part = ''] = f.run('wall.split', { wallId: bottom, point: vec(2000, 0) });
    expect(value(f, d)).toBe(width);
    f.run('wall.deleteNode', { wallId: bottom, end: 'end' });
    expect(f.model.elements[part]).toBeUndefined();
    expect(value(f, d)).toBe(width);
    f.run('wall.demolishPart', { wallId: bottom, from: vec(1500, 0), to: vec(2500, 0) });
    expect(value(f, d)).toBe(width);
  });
});
