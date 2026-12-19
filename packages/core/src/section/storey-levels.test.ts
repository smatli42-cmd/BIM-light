import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';
import { LEVEL_OVERHANG, sectionStoreyLevels } from './storey-levels.ts';

const v = (x: number, y: number) => ({ x, y });

function scene() {
  const f = fixture();
  f.line(v(0, 0), v(6000, 0));
  const [s2] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id] = f.run('section.create', { start: v(3000, -2000), end: v(3000, 5000) });
  return { f, s2: s2 as string, sectionId: id as string };
}

describe('správa podlaží 7: úrovně podlaží v řezu (Revit Levels)', () => {
  it('správa podlaží 7: řez zná čáry úrovní s id podlaží', () => {
    const { f, s2, sectionId } = scene();
    const levels = sectionStoreyLevels(f.model, sectionId);
    expect(levels.map((l) => [l.storeyId, l.z])).toEqual([
      [f.storeyId, 0],
      [s2, 3000],
    ]);
  });

  it('úrovně 2026-12-19: pomocné značky – do kresby řezu (tisk, PDF) se úrovně podlaží nekreslí', () => {
    const { f, s2, sectionId } = scene();
    const ps = drawSection(f.model, sectionId).primitives;
    expect(ps.some((p) => p.source.elementId === s2 || p.source.elementId === f.storeyId)).toBe(false);
    expect(ps.some((p) => p.kind === 'text' && p.text.includes('2.NP'))).toBe(false);
    const l = sectionStoreyLevels(f.model, sectionId).find((x) => x.storeyId === s2);
    expect(l).toMatchObject({ name: '2.NP', value: '+3,000', custom: { left: false, right: false } });
  });

  it('úrovně 2026-12-19: čára přesahuje kresbu na obou stranách (značka na obou koncích)', () => {
    const { f, sectionId } = scene();
    const [l] = sectionStoreyLevels(f.model, sectionId);
    if (!l) throw new Error('úroveň 1.NP');
    const xs = drawSection(f.model, sectionId).primitives.flatMap((p) =>
      p.kind === 'line' ? p.points.map((q) => q.x) : [],
    );
    const over = LEVEL_OVERHANG * (f.model.sections[sectionId]?.scale ?? 100);
    expect(l.x0).toBeCloseTo(Math.min(...xs) - over);
    expect(l.x1).toBeCloseTo(Math.max(...xs) + over);
  });

  it('úrovně 2026-12-19: konec se táhne do strany jen v tomto pohledu, každý zvlášť; null vrátí automatiku', () => {
    const { f, s2, sectionId } = scene();
    const before = sectionStoreyLevels(f.model, sectionId).find((x) => x.storeyId === s2)!;
    f.run('section.setStoreyLevelExtent', { sectionId, storeyId: s2, end: 'right', x: 1500 });
    const after = sectionStoreyLevels(f.model, sectionId);
    expect(after.find((x) => x.storeyId === s2)).toMatchObject({
      x0: before.x0,
      x1: 1500,
      custom: { left: false, right: true },
    });
    expect(after.find((x) => x.storeyId === f.storeyId)?.x1).toBe(before.x1);
    f.run('section.setStoreyLevelExtent', { sectionId, storeyId: s2, end: 'right', x: null });
    expect(f.model.sections[sectionId]?.storeyLevelExtents).toBeUndefined();
  });

  it('úrovně 2026-12-19: vypnutá položka kresby „Úrovně podlaží v řezu“ skryje i značky', () => {
    const { f, sectionId } = scene();
    f.run('display.setItems', { viewId: sectionId, items: { 'section.levelLine': { visible: false } } });
    expect(sectionStoreyLevels(f.model, sectionId)).toEqual([]);
  });

  it('správa podlaží 7: tažení = storey.update elevation, podlaží nad se posunou', () => {
    const { f, s2 } = scene();
    f.run('storey.update', { storeyId: s2, elevation: 3200 });
    expect(f.model.storeys[s2]?.elevation).toBe(3200);
    expect(f.model.storeys[f.storeyId]?.height).toBe(3200);
  });
});
