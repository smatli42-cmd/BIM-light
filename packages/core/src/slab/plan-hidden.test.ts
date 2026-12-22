// Hlášení uživatele 2026-12-09: obrys desky pod řezanou stěnou se v půdorysu nekreslí (Revit / Archicad).
import { describe, expect, it } from 'vitest';
import { dist, vec } from '../geometry/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';

const slab = (f: Fixture, from: number, to: [number, number]) =>
  f.run('slab.create', {
    storeyId: f.storeyId,
    typeId: Object.values(f.model.slabTypes).find((t) => t.name === 'Podlaha anhydrit 150')!.id,
    rect: { a: vec(from, from), b: vec(...to) },
  })[0]!;

const lines = (f: Fixture, id: string) =>
  drawView(f.model, f.viewId).primitives.filter(
    (p): p is Extract<Primitive, { kind: 'line' }> => p.kind === 'line' && p.source?.elementId === id,
  );

/** Celková nakreslená délka obrysu desky (mm). */
const drawn = (f: Fixture, id: string) =>
  Math.round(
    lines(f, id).reduce((sum, l) => {
      const pts = l.closed ? [...l.points, l.points[0]!] : l.points;
      return sum + pts.slice(1).reduce((s, p, i) => s + dist(pts[i]!, p), 0);
    }, 0),
  );

describe('hlášení uživatele 2026-12-09 / hrana desky pod řezanou stěnou není v půdorysu vidět', () => {
  it('hlášení uživatele 2026-12-09: deska přesahující do stěn – obrys ve stěnách se nekreslí', () => {
    const f = fixture();
    room(f);
    expect(drawn(f, slab(f, -150, [4150, 3150]))).toBe(0);
  });

  it('hlášení uživatele 2026-12-09: hrana na líci stěny a vně stěn zůstává celá', () => {
    const f = fixture();
    room(f);
    const inner = slab(f, 0, [4000, 3000]);
    expect(drawn(f, inner)).toBe(14000);
    expect(lines(f, inner).map((l) => l.closed)).toEqual([true]);
    expect(drawn(f, slab(f, -600, [4600, 3600]))).toBe(18800);
  });

  it('hlášení uživatele 2026-12-09: v dveřním otvoru je hrana vidět, pod oknem s parapetem ne', () => {
    const f = fixture();
    const [left, , right] = room(f);
    f.run('opening.create', { wallId: left, offset: 1500, width: 900, sill: 0, height: 2100 });
    f.run('opening.create', { wallId: right, offset: 1500, width: 1200, sill: 900, height: 1200 });
    expect(drawn(f, slab(f, -150, [4150, 3150]))).toBe(900);
  });

  it('hlášení uživatele 2026-12-09: hrana po líci se přeruší v místě napojené příčky', () => {
    const f = fixture();
    room(f);
    f.line(vec(0, 1500), vec(4000, 1500), {
      typeId: f.type('Příčka 150'),
      referenceLine: 'axis',
      autoConnect: true,
    });
    expect(drawn(f, slab(f, 0, [4000, 3000]))).toBe(14000 - 2 * 150);
  });

  it('kontrola DS2: pod skrytou stěnou (Skrýt v pohledu, izolace desky) je obrys desky celý', () => {
    const f = fixture();
    const walls = room(f);
    const id = slab(f, -150, [4150, 3150]);
    f.run('view.isolateTemporary', { viewId: f.viewId, elementIds: [id] });
    expect(drawn(f, id)).toBe(15200);
    f.run('view.resetTemporary', { viewId: f.viewId });
    f.run('view.hideElements', { viewId: f.viewId, elementIds: walls });
    expect(drawn(f, id)).toBe(15200);
  });

  it('kontrola DS2: konstrukční zobrazení – nekreslená stěna ani vrstva hranu desky nezakrývá', () => {
    const f = fixture();
    room(f);
    f.line(vec(0, 1500), vec(4000, 1500), {
      typeId: f.type('Příčka 150'),
      referenceLine: 'axis',
      autoConnect: true,
    });
    const id = slab(f, 0, [4000, 3000]);
    expect(drawn(f, id)).toBe(13700);
    f.run('display.setItems', {
      viewId: f.viewId,
      items: { 'wall.composition': { options: { scope: 'bearing-core' } } },
    });
    expect(drawn(f, id)).toBe(14000);
  });
});
