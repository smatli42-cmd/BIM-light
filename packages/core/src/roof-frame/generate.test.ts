import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';
import { rafterPositions } from './rafters.ts';

interface Beam {
  id: string;
  role: string;
  typeName: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  length: number;
  startCut?: { kind: string; elementId?: string };
  endCut?: { kind: string; elementId?: string };
  locked: boolean;
  generated: boolean;
}

function roof(shape: string, extra: Record<string, unknown> = {}) {
  const c = start();
  const typeId = must(
    c.ai.call<{ id: string; name: string }[]>('roofType.list').find((t) => t.name.startsWith('Šikmá')),
  ).id;
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape,
    slope: 45,
    overhang: 500,
    refOffset: 600,
    ...extra,
  });
  const beams = (role?: string) => c.ai.call<Beam[]>('beam.list', role ? { role } : {});
  return { ...c, roofId: must(roofId), beams };
}

describe('rozhodnutí 11 / krovy: generátor krovu S4b', () => {
  it('rozhodnutí 11 / krovy: krokve se dělí rovnoměrně, rozteč nejvýš zadaná, krajní bokem na líci zdi', () => {
    const p = rafterPositions([0, 10000], [-500, 10500], 80, 900, [true, true]);
    const inner = p.filter((x) => !x.id.startsWith('g'));
    expect(inner[0]?.s).toBe(40);
    expect(inner.at(-1)?.s).toBe(9960);
    expect(inner).toHaveLength(13);
    expect((9960 - 40) / 12).toBeLessThanOrEqual(900);
    expect(p.map((x) => x.id).filter((x) => x.startsWith('g'))).toEqual(['g0', 'g1']);
  });

  it('rozhodnutí 11 / krovy: sedlová – pozednice, vrcholová vaznice, krokve okap → hřeben se svislými řezy', () => {
    const c = roof('gable');
    c.ai.call('roofFrame.create', { roofId: c.roofId, collars: false });
    const plates = c.beams('wallplate');
    expect(plates).toHaveLength(2);
    expect(plates.every((b) => b.start.z === 600 && b.end.z === 600)).toBe(true);
    const purlin = must(c.beams('purlin')[0]);
    expect(purlin.length).toBe(11000);
    expect(purlin.start.z).toBe(4600);
    const rafters = c.beams('rafter');
    // Krokve 100/200 (nosná vrstva 200): 2 roviny × (11 polí + 1 + 2 v přesahu štítu).
    expect(must(rafters[0]).typeName).toBe('100/200 C24');
    expect(rafters).toHaveLength(2 * 14);
    expect(rafters.every((r) => r.startCut?.kind === 'vertical' && r.endCut?.kind === 'vertical')).toBe(true);
    const low = must(rafters.find((r) => Math.abs(r.start.y + 500) < 1));
    expect(low.start.z).toBe(100);
    expect(low.end).toMatchObject({ y: 4000, z: 4600 });
    expect(rafters.every((r) => r.generated && !r.locked)).toBe(true);
  });

  it('rozhodnutí 11 / krovy: valbová – nárožní krokve, námětky oříznuté k nárožní krokvi', () => {
    const c = roof('hip');
    c.ai.call('roofFrame.create', { roofId: c.roofId, collars: false });
    const hips = c.beams('hip');
    expect(hips).toHaveLength(4);
    expect(hips.every((h) => h.start.z < h.end.z && h.endCut?.kind === 'vertical')).toBe(true);
    const jacks = c.beams('rafter').filter((r) => r.endCut?.kind === 'element');
    expect(jacks.length).toBeGreaterThan(8);
    expect(jacks.every((j) => hips.some((h) => h.id === j.endCut?.elementId))).toBe(true);
    expect(c.beams('purlin')).toHaveLength(1);
  });

  it('rozhodnutí 11 / krovy: L s úžlabím – úžlabní krokve a námětky od úžlabí', () => {
    const c = start();
    const typeId = must(c.ai.call<{ id: string; name: string }[]>('roofType.list')[0]).id;
    const outline = [
      { x: 0, y: 0 },
      { x: 10000, y: 0 },
      { x: 10000, y: 10000 },
      { x: 6000, y: 10000 },
      { x: 6000, y: 6000 },
      { x: 0, y: 6000 },
    ];
    const [roofId] = c.ai.call<string[]>('roof.create', {
      storeyId: c.storeyId,
      typeId,
      outline,
      shape: 'hip',
      slope: 40,
    });
    c.ai.call('roofFrame.create', { roofId });
    const beams = c.ai.call<Beam[]>('beam.list');
    const valleys = beams.filter((b) => b.role === 'valley');
    expect(valleys).toHaveLength(1);
    const fromValley = beams.filter((b) => b.role === 'rafter' && b.startCut?.elementId === valleys[0]?.id);
    expect(fromValley.length).toBeGreaterThan(4);
  });

  it('rozhodnutí 11 / krovy: kleštiny párové ve výšce k podlaží, vazný trám jeden v ose', () => {
    const c = roof('gable');
    c.ai.call('roofFrame.create', { roofId: c.roofId, collarHeight: 3000 });
    const pairs = c.beams('collar');
    expect(pairs.length).toBe(2 * 14);
    expect(pairs.every((b) => b.start.z === 3000 && b.end.z === 3000)).toBe(true);
    // Konce na horním líci krokví: výška horního líce v ose kleštiny = 3000.
    // Rovina 45°, ref. čára 600 nad podlažím na y = 0, krokve 200 → horní líc 600 + y + 200·√2.
    const one = must(pairs[0]);
    expect(Math.min(one.start.y, one.end.y)).toBeCloseTo(3000 - 600 - 200 * Math.SQRT2, 0);
    expect(Math.max(one.start.y, one.end.y)).toBeCloseTo(8000 - (3000 - 600 - 200 * Math.SQRT2), 0);
    c.ai.call('roofFrame.update', { roofId: c.roofId, collarKind: 'tie' });
    expect(c.beams('collar')).toHaveLength(14);
  });
});
