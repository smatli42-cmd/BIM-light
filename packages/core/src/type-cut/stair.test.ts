// Vzorové schodiště pro náhled typu (docs/maketa-editor-typu-ostatni.md 2.6): řez, tělesa a půdorys z generátorů.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { StairType } from '../stair/types.ts';
import { stairPartSolids, stairSample, stairTypeCut } from './stair.ts';
import { stairTypePlan } from './stair-plan.ts';

const P = 'maketa-editor-typu-ostatni / 2.6';
const FLOORS = { foot: 120, head: 120 };

function typed(create: Record<string, unknown>, patch: Record<string, unknown> = {}) {
  const f = fixture();
  const [typeId = ''] = f.run('stairType.create', create);
  if (Object.keys(patch).length) f.run('stairType.setPart', { typeId, ...patch });
  return { f, t: () => f.model.stairTypes[typeId] as StairType, typeId };
}

const span = (shapes: readonly { outer: readonly { x: number; y: number }[] }[]) => {
  const pts = shapes.flatMap((s) => s.outer);
  return [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))].map(Math.round);
};

describe('náhled typu schodiště', () => {
  it(`${P}: řez má každý díl zvlášť; deska dosedne na nosnou úroveň podle skladby podlahy`, () => {
    const { f, t } = typed({ assembly: 'zb-deska-obklad' }, { part: 'body', foot: { auto: true } });
    const cut = stairTypeCut(stairSample(f.model, t(), 7, FLOORS), [-400, 2100]);
    expect(cut.own.map((p) => [p.layer, p.fn])).toEqual([
      [0, 'core'],
      [1, 'finish'],
      [2, 'finish'],
    ]);
    expect(span(cut.own[0]!.shapes)[0]).toBe(-120);
    expect(span(cut.own[1]!.shapes)[1]).toBe(6 * 170);
    expect(cut.behind).toEqual([]);
    // Desky pod podlahou: vršek je nosná úroveň dole i nahoře.
    expect(cut.env.map((p) => span(p.shapes)[1])).toEqual([-120, 7 * 170 - 120]);
  });

  it(`${P}: boční schodnice je za rovinou řezu, tvar ramene drží nejvyšší výška a nejmenší šířka stupně`, () => {
    const { f, t } = typed({ assembly: 'bocnice' });
    const s = stairSample(f.model, { ...t(), riserMax: 180, treadMin: 270 }, 7, FLOORS);
    expect([s.g.steps.riser, s.g.steps.tread]).toEqual([180, 270]);
    const cut = stairTypeCut(s, [-400, 2100]);
    expect(cut.own.map((p) => p.layer)).toEqual([1]);
    expect(cut.behind.map((b) => b.index)).toEqual([0]);
  });

  it.each(['zb-170-290', 'schodnicove', 'konzolove', 'bocni-schodnice'])(
    `${P}: typ %s bez skladby má tělesa u svých dílů`,
    (from) => {
      const { f, t } = typed({ from });
      const parts = stairPartSolids(stairSample(f.model, t(), 7, FLOORS));
      expect(parts.length).toBeGreaterThan(0);
      for (const p of parts) expect(p.solids.length).toBeGreaterThanOrEqual(6);
    },
  );

  it(`${P}: typ s vřetenem má v náhledu vřetenové schodiště i řez středem`, () => {
    const { f, t } = typed({ assembly: 'vretenove' });
    const s = stairSample(f.model, t(), 15, FLOORS, true);
    expect(stairPartSolids(s).every((p) => p.solids.length > 0)).toBe(true);
    const cut = stairTypeCut(s, [-1200, 1200]);
    expect(cut.own.map((p) => p.layer)).toContain(0);
    expect(cut.behind.some((b) => b.index === 1)).toBe(true);
    expect(stairTypePlan(s, 1200).steps.length).toBeGreaterThan(10);
  });

  it(`${P}: půdorys drží Zobrazit, rovinu řezu, čáru řezu a výstupní čáru typu`, () => {
    const { f, t } = typed({ assembly: 'zb-deska' });
    const plan = (p: Partial<StairType['plan']>) =>
      stairTypePlan(stairSample(f.model, { ...t(), plan: { ...t().plan, ...p } }, 16, FLOORS), 1200);
    const both = plan({});
    expect(new Set(both.steps.map((l) => l.part))).toEqual(new Set(['below', 'above']));
    expect([both.breaks.length, both.walk.length > 0]).toEqual([1, true]);
    expect(new Set(plan({ show: 'below' }).steps.map((l) => l.part))).toEqual(new Set(['below']));
    expect(plan({ show: 'all' }).at).toBeNull();
    expect(plan({ cutLine: 'double' }).breaks).toHaveLength(2);
    expect(plan({ walkline: false }).walk).toEqual([]);
    expect(plan({ cutAbove: 600 }).at!.point.x).toBeLessThan(both.at!.point.x);
  });
});
