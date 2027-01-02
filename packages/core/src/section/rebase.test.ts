// Revize 33-1: posun nebo prodloužení čáry řezu podél ní nechá kresbu, značky a kóty řezu u konstrukce.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';

function scene() {
  const f = fixture();
  const wall = f.line(vec(3000, -2000), vec(3000, 2000));
  const [s = ''] = f.run('section.create', { start: vec(0, 0), end: vec(8000, 0) });
  const [draft = ''] = f.run('draft.create', {
    sectionId: s,
    shape: { kind: 'line', a: vec(3000, 0), b: vec(3000, 1000) },
  });
  const [level = ''] = f.run('levelDim.create', {
    sectionId: s,
    ref: { kind: 'edge', elementId: wall, edge: 'top' },
    at: 3500,
  });
  const state = () => {
    const shape = f.model.drafts[draft]?.shape;
    return [shape?.kind === 'line' ? shape.a.x : NaN, f.model.levelDims[level]?.at].map((x) =>
      Math.round(x ?? NaN),
    );
  };
  return { f, s, wall, state };
}

describe('revize 33-1: anotace řezu při změně jeho čáry', () => {
  it('revize 33-1: posun po délce řezu – kresba i výšková kóta zůstanou u stěny; kolmý posun nic nemění', () => {
    const { f, s, state } = scene();
    expect(state()).toEqual([3000, 3500]);
    f.run('section.move', { sectionId: s, delta: vec(1000, 0) });
    expect(state()).toEqual([2000, 2500]);
    f.run('section.move', { sectionId: s, delta: vec(0, 500) });
    expect(state()).toEqual([2000, 2500]);
    f.run('selection.move', { sectionIds: [s], vector: vec(-1000, 0) });
    expect(state()).toEqual([3000, 3500]);
  });

  it('revize 33-1: prodloužení řezu doleva posune kresbu, doprava ne; obrácený směr ji překlopí', () => {
    const { f, s, state } = scene();
    f.run('section.update', { sectionId: s, end: vec(9000, 0) });
    expect(state()).toEqual([3000, 3500]);
    f.run('section.update', { sectionId: s, start: vec(-2000, 0) });
    expect(state()).toEqual([5000, 5500]);
    f.run('section.update', { sectionId: s, direction: 'right' });
    // Řez je dlouhý 11 m, výkres je zrcadlový.
    expect(state()).toEqual([6000, 5500]);
  });

  it('revize 33-1: řez posunutý společně s domem si kresbu nese s sebou', () => {
    const { f, s, wall, state } = scene();
    f.run('selection.move', { wallIds: [wall], sectionIds: [s], vector: vec(1000, 0) });
    expect(state()).toEqual([3000, 3500]);
  });

  it('revize 33-1: automatický pohled po přístavbě drží kresbu u fasády, po posunu celého domu také', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(6000, 0));
    const south = Object.values(f.model.sections).find((x) => x.auto && x.points.every((p) => p.y < 0))!;
    const [d = ''] = f.run('draft.create', {
      sectionId: south.id,
      shape: { kind: 'line', a: vec(2000, 0), b: vec(2000, 1000) },
    });
    const now = () => f.model.sections[south.id]!;
    const left = () => Math.min(...now().points.map((p) => p.x));
    /** Místo kresby v půdorysu (x). */
    const at = (id: Id) => {
      const sh = f.model.drafts[id]!.shape;
      return Math.round(left() + (sh.kind === 'line' ? sh.a.x : NaN));
    };
    const x = at(d);
    const b = f.line(vec(-3000, 0), vec(-3000, 4000));
    expect(at(d)).toBe(x);
    f.run('selection.move', { wallIds: [a, b], vector: vec(5000, 0) });
    expect(at(d)).toBe(x + 5000);
  });
});
