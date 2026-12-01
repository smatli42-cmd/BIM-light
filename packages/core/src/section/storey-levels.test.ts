import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { sectionStoreyLevelAt, sectionStoreyLevels } from './storey-levels.ts';
import { LEVEL_LEFT } from './levels.ts';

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

  it('správa podlaží 7: čára se chytá u praporku vlevo, ne uprostřed budovy', () => {
    const { f, s2, sectionId } = scene();
    const l = sectionStoreyLevels(f.model, sectionId).find((x) => x.storeyId === s2);
    if (!l) throw new Error('úroveň 2.NP');
    const scale = f.model.sections[sectionId]?.scale ?? 100;
    const atFlag = v(l.x0 + (LEVEL_LEFT / 2) * scale, 3010);
    expect(sectionStoreyLevelAt(f.model, sectionId, atFlag, 50)?.storeyId).toBe(s2);
    expect(
      sectionStoreyLevelAt(f.model, sectionId, v(l.x0 + LEVEL_LEFT * scale + 1000, 3000), 50),
    ).toBeNull();
  });

  it('správa podlaží 7: tažení = storey.update elevation, podlaží nad se posunou', () => {
    const { f, s2 } = scene();
    f.run('storey.update', { storeyId: s2, elevation: 3200 });
    expect(f.model.storeys[s2]?.elevation).toBe(3200);
    expect(f.model.storeys[f.storeyId]?.height).toBe(3200);
  });
});
