// Smazat uzel = sloučení dvou stěn v přímce (revize 09-2): co bylo na druhé stěně, přejde na sloučenou
// (elektro, značka typu, výškové kóty a popis skladby v řezu) a stěny, které se liší výškou, stavem nebo
// polohou těla, se nesloučí – dřív se rozdíl tiše zahodil.
import { describe, expect, it } from 'vitest';
import { sectionDimPoints } from '../../section-dim/points.ts';
import { vec } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { checkIntegrity } from '../../integrity/check.ts';
import { electroFrame } from '../../electro/place.ts';
import { electroTypeId } from '../../electro/library.ts';
import { fixture, near, type Fixture } from '../../testing/fixture.ts';
import { allWalls } from '../../wall/queries.ts';

/** Stěna 0 → 6000 rozdělená v x = 2000: `a` je levá část, `b` pravá. */
function split() {
  const f = fixture();
  const a = f.line(vec(0, 0), vec(6000, 0));
  f.run('wall.split', { wallId: a, point: vec(2000, 0) });
  const b = allWalls(f.model).find((w) => w.id !== a)?.id as Id;
  return { f, a, b };
}

const issues = (f: Fixture) => checkIntegrity(f.model).map((i) => i.message);

function refused(f: Fixture, a: Id, message: RegExp) {
  const r = f.editor.execute('wall.deleteNode', { wallId: a, end: 'end' });
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.error.message).toMatch(message);
  expect(allWalls(f.model)).toHaveLength(2);
}

describe('revize 09-2: sloučení stěn v uzlu', () => {
  it('revize 09-2: elektro prvek z druhé stěny zůstane na místě a patří sloučené stěně', () => {
    const { f, a, b } = split();
    const [el] = f.run('electro.create', { typeId: electroTypeId('switch1'), wallId: b, offset: 1500 });
    const before = electroFrame(f.model, f.model.electroElements[el as Id]!)?.origin;
    f.run('wall.deleteNode', { wallId: a, end: 'end' });
    const after = f.model.electroElements[el as Id];
    expect(after?.host).toMatchObject({ kind: 'wall', wallId: a });
    expect(near(electroFrame(f.model, after!)!.origin, before!)).toBe(true);
    expect(issues(f)).toEqual([]);
  });

  it('revize 09-2: značka typu, výšková kóta a popis skladby druhé stěny přejdou na sloučenou stěnu', () => {
    const { f, a, b } = split();
    f.run('wallTag.create', { wallIds: [b], viewId: f.viewId });
    const [section] = f.run('section.create', { start: vec(4000, -2000), end: vec(4000, 2000) });
    const ref = { kind: 'edge', elementId: b, edge: 'top' };
    const [level] = f.run('levelDim.create', { sectionId: section, ref, at: 500 });
    const [tag] = f.run('compositionTag.create', { sectionId: section, elementId: b, at: vec(2000, 1500) });
    f.run('wall.deleteNode', { wallId: a, end: 'end' });
    expect(allWalls(f.model)).toHaveLength(1);
    expect(Object.values(f.model.wallTags).map((t) => t.wallId)).toEqual([a]);
    expect(f.model.levelDims[level as Id]?.ref).toMatchObject({ kind: 'edge', elementId: a });
    expect(f.model.compositionTags[tag as Id]?.elementId).toBe(a);
    expect(issues(f)).toEqual([]);
  });

  it('revize 09-2: má-li značku typu i první stěna, značka druhé zanikne (jedna stěna = jedna značka)', () => {
    const { f, a, b } = split();
    f.run('wallTag.create', { wallIds: [a, b], viewId: f.viewId });
    f.run('wall.deleteNode', { wallId: a, end: 'end' });
    expect(Object.values(f.model.wallTags).map((t) => t.wallId)).toEqual([a]);
    expect(issues(f)).toEqual([]);
  });

  it.each([false, true])(
    'koty v řezu 2027-01-01: kóta na hranice vrstev druhé stěny přejde na sloučenou stěnu (proti směru: %s)',
    (reverse) => {
      const f = fixture();
      const typeId = f.type('Obvodová zateplená 465');
      const a = f.line(vec(0, 0), vec(2000, 0), { typeId });
      const connections = [{ end: reverse ? 'end' : 'start', wallId: a, at: 'ATEND' }];
      const b = reverse
        ? f.line(vec(6000, 0), vec(2000, 0), { typeId, side: 'right', connections })
        : f.line(vec(2000, 0), vec(6000, 0), { typeId, connections });
      const [sectionId] = f.run('section.create', {
        ...{ start: vec(4000, -2000), end: vec(4000, 2000), styleId: f.style('Projekt') },
      });
      const layer = (boundary: number) => ({ kind: 'layer', elementId: b, boundary });
      f.run('sectionDim.create', { sectionId, a: layer(1), b: layer(2), offset: 1000 });
      const points = () =>
        Object.values(f.model.sectionDims).map((d) =>
          sectionDimPoints(f.model, f.model.sections[sectionId!]!, d),
        );
      const was = points();
      f.run('wall.deleteNode', { wallId: a, end: 'end' });
      expect(Object.values(f.model.sectionDims)).toMatchObject([
        { a: { elementId: a }, b: { elementId: a } },
      ]);
      expect(points()).toEqual(was);
    },
  );

  it('revize 09-2: stěny s různou výškou, stavem nebo polohou těla se nesloučí', () => {
    const high = split();
    high.f.run('wall.setHeight', {
      wallIds: [high.b],
      height: { baseOffset: 0, top: { kind: 'height', value: 1200 } },
    });
    refused(high.f, high.a, /výšk/);
    const old = split();
    old.f.run('wall.setProperties', { wallIds: [old.b], status: 'existing' });
    refused(old.f, old.a, /stav/);
    const flipped = split();
    flipped.f.run('wall.flipSide', { wallIds: [flipped.b] });
    refused(flipped.f, flipped.a, /poloh/);
  });
});
