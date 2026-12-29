// Revize 09-3: rozdělení stěny (i vybourání úseku a oříznutí uprostřed) – co na stěně viselo, zůstane na
// místě a u správné části. Rozdělení je opak sloučení (wall.deleteNode, revize 09-2) a chová se souměrně.
import { describe, expect, it } from 'vitest';
import type { Beam } from '../../beam/types.ts';
import { dimensionLine } from '../../dimension/align.ts';
import { measureDimension } from '../../dimension/measure.ts';
import type { Dimension } from '../../dimension/types.ts';
import { electroFrame } from '../../electro/place.ts';
import { electroFixture, T } from '../../electro/test-helpers.ts';
import { vec } from '../../geometry/index.ts';
import { leafMembers } from '../../group/members.ts';
import { checkIntegrity } from '../../integrity/index.ts';
import type { Id } from '../../ids/index.ts';
import { signedArea } from '../../slab/geometry.ts';
import type { Slab } from '../../slab/types.ts';
import { fixture, room, type Fixture } from '../../testing/fixture.ts';
import { allWalls } from '../../wall/queries.ts';

const wallsOf = (f: Fixture, groupId: Id) =>
  leafMembers(f.model, groupId).filter((id) => f.model.elements[id]);
const lengths = (f: Fixture, ids: readonly Id[]) =>
  ids
    .map((id) => Math.round(Math.hypot(f.wall(id).path.end.x - f.wall(id).path.start.x)))
    .sort((a, b) => a - b);
const dim = (f: Fixture, id: Id) => f.model.dimensions[id] as Dimension;

describe('revize 09-3: rozdělení stěny a navázané prvky', () => {
  function grouped() {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [g = ''] = f.run('group.create', { memberIds: [w], name: 'S1' });
    const [g2 = ''] = f.run('group.copy', { groupId: g, vector: vec(0, 8000) });
    return { f, w, g, g2 };
  }

  it('revize 09-3: nová část rozdělené stěny patří do skupiny; propojená instance má obě části', () => {
    const { f, w, g, g2 } = grouped();
    const [b = ''] = f.run('wall.split', { wallId: w, point: vec(2000, 0) });
    expect(wallsOf(f, g).sort()).toEqual([w, b].sort());
    expect(lengths(f, wallsOf(f, g2))).toEqual([2000, 4000]);
    expect(allWalls(f.model)).toHaveLength(4);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 09-3: vybourání úseku stěny ve skupině – všechny tři části jsou ve skupině i v propojené instanci', () => {
    const { f, w, g, g2 } = grouped();
    f.run('wall.demolishPart', { wallId: w, from: vec(2000, 0), to: vec(3000, 0) });
    expect(lengths(f, wallsOf(f, g))).toEqual([1000, 2000, 3000]);
    expect(lengths(f, wallsOf(f, g2))).toEqual([1000, 2000, 3000]);
    const status = wallsOf(f, g2).map((id) => f.wall(id).status);
    expect(status.filter((s) => s === 'demolished')).toHaveLength(1);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 2026-12-29: vybouraný úsek je mezi oběma body, ať se zadají v kterémkoli pořadí', () => {
    for (const [from, to] of [
      [2000, 3000],
      [3000, 2000],
    ] as const) {
      const f = fixture();
      const w = f.line(vec(0, 0), vec(6000, 0));
      f.run('wall.demolishPart', { wallId: w, from: vec(from, 0), to: vec(to, 0) });
      const gone = allWalls(f.model).filter((x) => x.status === 'demolished');
      expect(gone.map((x) => [x.path.start.x, x.path.end.x])).toEqual([[2000, 3000]]);
    }
  });

  it('revize 09-3: kóta mezi čely stěny měří po rozdělení dál celou délku a čára zůstane na místě', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [id = ''] = f.run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: w, face: 'start' },
        { wallId: w, face: 'end' },
      ],
      viewId: f.viewId,
    });
    const line = dimensionLine(f.model, dim(f, id));
    const [b = ''] = f.run('wall.split', { wallId: w, point: vec(2000, 0) });
    expect(measureDimension(f.model, dim(f, id))).toBeCloseTo(6000, 3);
    const d = dim(f, id);
    expect(d.kind === 'linear' && d.refs.map((r) => ('wallId' in r ? r.wallId : ''))).toEqual([w, b]);
    expect(dimensionLine(f.model, d)?.c).toBeCloseTo(line?.c ?? NaN, 3);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 09-3: příčná kóta od líce dělené stěny zůstane na místě a měří stejně', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const other = f.line(vec(0, 4000), vec(6000, 4000));
    const [id = ''] = f.run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: w, face: 'ref' },
        { wallId: other, face: 'ref' },
      ],
      viewId: f.viewId,
    });
    const before = { v: measureDimension(f.model, dim(f, id)), line: dimensionLine(f.model, dim(f, id)) };
    f.run('wall.split', { wallId: w, point: vec(1000, 0) });
    expect(measureDimension(f.model, dim(f, id))).toBeCloseTo(before.v, 3);
    const line = dimensionLine(f.model, dim(f, id));
    expect(line?.start.x).toBeCloseTo(before.line?.start.x ?? NaN, 3);
    expect(line?.start.y).toBeCloseTo(before.line?.start.y ?? NaN, 3);
  });

  it('revize 09-3: kóta k hraně okna za bodem rozdělení odkazuje na novou část a měří stejně', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [op = ''] = f.run('opening.create', { wallId: w, offset: 4000, width: 1000 });
    const [id = ''] = f.run('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: w, face: 'start' },
        { wallId: w, openingId: op, face: 'start' },
      ],
      viewId: f.viewId,
    });
    const [b = ''] = f.run('wall.split', { wallId: w, point: vec(2000, 0) });
    expect(f.model.openings[op]?.hostId).toBe(b);
    expect(measureDimension(f.model, dim(f, id))).toBeCloseTo(4000, 3);
    const d = dim(f, id);
    expect(d.kind === 'linear' && d.refs.map((r) => ('wallId' in r ? r.wallId : ''))).toEqual([w, b]);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 09-3: značka typu za bodem rozdělení přejde na novou část a zůstane na místě', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [tag = ''] = f.run('wallTag.create', { wallIds: [w], position: 0.75, viewId: f.viewId });
    const [b = ''] = f.run('wall.split', { wallId: w, point: vec(2000, 0) });
    const t = f.model.wallTags[tag];
    expect(t?.wallId).toBe(b);
    // 0,75 × 6000 = 4500 od začátku = 2500 od začátku nové části dlouhé 4000.
    expect(t?.position).toBeCloseTo(2500 / 4000, 6);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 09-3, navrh-deska-sleduje-steny / 3.2 bod 8: deska na stěnách má po rozdělení v hraně obě části a stejný tvar', () => {
    const f = fixture();
    const walls = room(f, 4000, 3000);
    const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'structure')!.id;
    const [slabId = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, walls: { wallIds: walls } });
    const slab = () => f.model.elements[slabId] as Slab;
    const linked = () => (slab().edges ?? []).flatMap((e) => e.link?.wallIds ?? []);
    const area = Math.abs(signedArea(slab().outline));
    const [b = ''] = f.run('wall.split', { wallId: walls[1], point: vec(1500, 3000) });
    expect(linked()).toContain(b);
    expect(linked()).toHaveLength(5);
    expect(Math.abs(signedArea(slab().outline))).toBeCloseTo(area, 0);
    // Vazba žije dál: posun protější stěny obrys přepočítá.
    f.run('wall.move', { wallIds: [walls[3]], vector: vec(0, -500) });
    expect(Math.abs(signedArea(slab().outline))).not.toBeCloseTo(area, 0);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 09-3: oříznutí stěny uprostřed – obě zbylé části jsou ve skupině i v propojené instanci', () => {
    const { f, w, g, g2 } = grouped();
    f.line(vec(2000, -1000), vec(2000, 1000));
    f.line(vec(3000, -1000), vec(3000, 1000));
    f.run('element.trim', { elementId: w, point: vec(2500, 0) });
    expect(wallsOf(f, g)).toHaveLength(2);
    expect(wallsOf(f, g2)).toHaveLength(2);
    expect(lengths(f, wallsOf(f, g2))).toEqual(lengths(f, wallsOf(f, g)));
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 09-3: zásuvka za bodem rozdělení přejde na novou část a zůstane na místě', () => {
    const f = electroFixture();
    const [id = ''] = f.run('electro.create', {
      typeId: T('socket'),
      wallId: f.wallId,
      offset: 5000,
      side: 'ref',
    });
    const at = () => electroFrame(f.model, f.model.electroElements[id]!)?.origin;
    const before = at();
    const r = f.editor.execute('wall.split', { wallId: f.wallId, point: vec(2000, 0) });
    expect(r.ok && r.notes).toBeFalsy();
    const host = f.model.electroElements[id]?.host;
    expect(host?.kind === 'wall' && host.wallId).toBe(r.ok && r.created[0]);
    expect(at()).toEqual(before);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('revize 09-3: pozednice na dělené stěně zůstane celá na místě (jako volný trám)', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [plate = ''] = f.run('beam.onWall', { wallIds: [w] });
    const beam = () => f.model.elements[plate] as Beam;
    const ends = [beam().start, beam().end];
    f.run('wall.split', { wallId: w, point: vec(2000, 0) });
    expect([beam().start, beam().end]).toEqual(ends);
    expect(beam().place).toBeUndefined();
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('fronta K8-2 / revize 09-3: kóta po oblouku měří po rozdělení obloukové stěny dál celou délku', () => {
    const f = fixture();
    const path = { kind: 'arc', start: vec(5000, 0), end: vec(-5000, 0), bulge: 1 };
    const [w = ''] = f.run('wall.create', { storeyId: f.storeyId, typeId: f.type('Zdivo 300'), path });
    const refs = [
      { wallId: w, face: 'start' },
      { wallId: w, face: 'end' },
    ];
    const arc = { wallId: w, face: 'ref' };
    const [id = ''] = f.run('dimension.create', { kind: 'linear', refs, arc, viewId: f.viewId });
    expect(measureDimension(f.model, dim(f, id))).toBeCloseTo(5000 * Math.PI, 3);
    const [b = ''] = f.run('wall.split', { wallId: w, point: vec(3000, 4000) });
    const d = dim(f, id);
    expect(d.kind === 'linear' && d.refs.map((r) => ('wallId' in r ? r.wallId : ''))).toEqual([w, b]);
    expect(measureDimension(f.model, d)).toBeCloseTo(5000 * Math.PI, 3);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});

describe('kontrola kola 8 R1204-3: kóta délky líce rozdělené stěny', () => {
  const lengthDim = (f: Fixture, wallId: Id, extra: Record<string, unknown> = {}) =>
    f.run('dimension.create', {
      kind: 'length',
      ref: { wallId, face: 'ref' },
      offset: -800,
      viewId: f.viewId,
      ...extra,
    })[0] as Id;
  const values = (f: Fixture) =>
    Object.values(f.model.dimensions)
      .map((d) => Math.round(measureDimension(f.model, d)))
      .sort((a, b) => a - b);

  it('R1204-3: volná stěna – kóta měří dál celou délku, čára stojí a zámek rozdělení nebrání', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const id = lengthDim(f, w);
    const c = dimensionLine(f.model, dim(f, id))?.c;
    f.run('dimension.setLocked', { dimensionId: id, locked: true });
    f.run('wall.split', { wallId: w, point: vec(2000, 0) });
    expect(values(f)).toEqual([6000]);
    expect(dimensionLine(f.model, dim(f, id))?.c).toBeCloseTo(c ?? NaN, 3);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('R1204-3: oblouková stěna – délka oblouku zůstane celá, poloměr také', () => {
    const f = fixture();
    const [w = ''] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'arc', start: vec(0, 0), end: vec(4000, 0), bulge: 0.5 },
    });
    lengthDim(f, w);
    lengthDim(f, w, { measure: 'radius' });
    const before = values(f);
    f.run('wall.split', { wallId: w, point: vec(2000, -1000) });
    expect(values(f)).toEqual(before);
  });

  it('R1204-3: stěna mezi šikmými rohy – místo jedné kóty dvě, součet je původní délka', () => {
    const f = fixture();
    const walls = room(f);
    lengthDim(f, walls[1]);
    const [total = 0] = values(f);
    f.run('wall.split', { wallId: walls[1], point: vec(1500, 3000) });
    const now = values(f);
    expect(now.reduce((a, b) => a + b, 0)).toBe(total);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
