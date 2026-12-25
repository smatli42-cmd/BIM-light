import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { viewLevelLook } from './look.ts';
import { drawLevelSymbol } from './symbol.ts';
import { levelTargets } from './targets.ts';
import { levelZ } from './value.ts';

const v = (x: number, y: number) => ({ x, y });
const lines = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'line' ? [p] : []));

function arrow(f: Fixture, scale: number, o: { below?: boolean; side?: 'left' | 'right' } = {}) {
  return drawLevelSymbol(
    { x: 0, z: 7951, text: '+7,951', below: o.below ?? false, filled: false, marker: 'arrow', rise: 4, ...o },
    viewLevelLook(f.model.display, f.model.views[f.viewId]!),
    scale,
    { role: 'x' },
  );
}

/** Strop ŽB 250 (omítka 10 + ŽB 250) nad místností a řez napříč. */
function scene(f: Fixture) {
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const [slab] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: v(0, 0), b: v(6000, 4000) },
    topOffset: 3000,
  });
  const [sec] = f.run('section.create', { start: v(3000, -1000), end: v(3000, 5000) });
  return { slab: slab as string, sec: sec as string };
}

describe('vzor uživatele 2026-11-30: výšková kóta šipkou s odkazovou čarou', () => {
  it('vzor uživatele / šipka: otevřené „V“ pod 45° hrotem na hraně, svislá čára k lomu, rameno vpravo', () => {
    const f = fixture();
    const ps = arrow(f, 50);
    expect(ps.some((p) => p.kind === 'fill' || (p.kind === 'line' && p.closed))).toBe(false);
    const [v1, lead] = lines(ps);
    const a = 2.5 * 0.5 * 50;
    expect(v1?.points).toEqual([v(-a, 7951 + a), v(0, 7951), v(a, 7951 + a)]);
    // Ze špičky svisle nahoru o 4 mm papíru, pak vodorovně doprava.
    const [tip, knee, end] = lead?.points ?? [];
    expect(tip).toEqual(v(0, 7951));
    expect(knee).toEqual(v(0, 7951 + 4 * 50));
    expect(end?.y).toBe(knee?.y);
    expect(end?.x).toBeGreaterThan(0);
  });

  it('vzor uživatele / hodnota: nad ramenem, zarovnaná k jeho začátku, stejná barva a pero jako čáry', () => {
    const f = fixture();
    const ps = arrow(f, 50);
    const t = ps.find((p) => p.kind === 'text');
    const [, lead] = lines(ps);
    expect(t?.kind === 'text' && t.align).toBe('left');
    expect(t?.kind === 'text' && t.text).toBe('+7,951');
    expect(t?.kind === 'text' && t.at.y).toBeGreaterThan(7951 + 4 * 50);
    expect(t?.kind === 'text' && t.at.x).toBeGreaterThan(0);
    expect(t?.kind === 'text' && t.at.x).toBeLessThan((lead?.points[2]?.x ?? 0) / 4);
    expect(t?.kind === 'text' && t.color).toBe(lead?.stroke.color);
    expect(new Set(lines(ps).map((l) => l.stroke.pen)).size).toBe(1);
  });

  it('základ 29: šipka, lom i písmo mají pevnou velikost na papíře (v mm výkresu × měřítko)', () => {
    const f = fixture();
    const knee = (s: number) => lines(arrow(f, s))[1]?.points[1]?.y ?? 0;
    expect((knee(100) - 7951) / 100).toBeCloseTo((knee(10) - 7951) / 10, 6);
    const h = (s: number) => arrow(f, s).find((p) => p.kind === 'text');
    expect(h(10)?.kind === 'text' && h(10)).toMatchObject({ heightMm: 1.8 });
    expect(h(100)?.kind === 'text' && h(100)).toMatchObject({ heightMm: 1.8 });
  });

  it('vzor uživatele / zrcadlení: rameno vlevo = text zarovnaný vpravo; pod hranou šipka hrotem nahoru', () => {
    const f = fixture();
    const left = arrow(f, 50, { side: 'left' });
    expect(lines(left)[1]?.points[2]?.x).toBeLessThan(0);
    expect(left.find((p) => p.kind === 'text')).toMatchObject({ align: 'right' });
    const below = lines(arrow(f, 50, { below: true }));
    expect(below[0]?.points[0]?.y).toBeLessThan(7951);
    expect(below[1]?.points[1]?.y).toBeLessThan(7951);
  });

  it('vzor uživatele / hranice vrstev desky: shora 0 = horní líc, 1 = rozhraní, 2 = spodní líc (asociativní)', () => {
    const f = fixture();
    const { slab, sec } = scene(f);
    const z = (b: number) => levelZ(f.model, { kind: 'layer', elementId: slab, boundary: b });
    expect([z(0), z(1), z(2), z(3)]).toEqual([3000, 2750, 2740, null]);
    // Cíle: jen vnitřní hranice (líce jsou hrany prvku).
    const layers = levelTargets(f.model, sec).filter((t) => t.ref.kind === 'layer');
    expect(layers.map((t) => t.z)).toEqual([2750]);
    const [id] = f.run('levelDim.create', {
      sectionId: sec,
      ref: { kind: 'layer', elementId: slab, boundary: 1 },
      at: 2000,
      marker: 'arrow',
    });
    f.run('slab.update', { slabIds: [slab], topOffset: 3200 });
    const ps = drawSection(f.model, sec).primitives.filter((p) => p.source.dimensionId === id);
    expect(ps.find((p) => p.kind === 'text')).toMatchObject({ text: '+2,950' });
  });

  it('vzor uživatele / příkazy: šipka má výchozí lom 4 mm a rameno vpravo, tažení mění lom a stranu, hrot stojí', () => {
    const f = fixture();
    const { slab, sec } = scene(f);
    const ref = { kind: 'edge', elementId: slab, edge: 'top' };
    const [id] = f.run('levelDim.create', { sectionId: sec, ref, at: 2000, marker: 'arrow' });
    const d = () => f.model.levelDims[id as string];
    expect(d()).toMatchObject({ marker: 'arrow', rise: 4, side: 'right', at: 2000 });
    f.run('levelDim.move', { levelDimId: id, rise: 9, side: 'left' });
    expect(d()).toMatchObject({ rise: 9, side: 'left', at: 2000 });
    f.run('levelDim.update', { levelDimId: id, marker: 'flag' });
    expect(d()?.marker).toBe('flag');
    f.run('levelDim.update', { levelDimId: id, locked: true });
    expect(f.editor.execute('levelDim.move', { levelDimId: id, rise: 2 }).ok).toBe(false);
    // Starší kóta bez pole marker = praporek (bez migrace).
    const [old] = f.run('levelDim.create', { sectionId: sec, ref, at: 1000 });
    expect(f.model.levelDims[old as string]?.marker).toBeUndefined();
  });
});
