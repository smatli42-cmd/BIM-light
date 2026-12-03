// Test výkonu překreslování na ukázkovém domě (revize 45-2, 54-1, 61-2): hlídá počet sestavení kresby
// z modelu (deterministické), čas jen s velkou rezervou (CI běží na pomalejším stroji).
import { describe, expect, it } from 'vitest';
import { at, attachPlan, attachSection, houseSection, houseSession } from '../testing/house-session.ts';
import { drawStats } from './drawings.ts';

const MOVES = 100;

describe('revize 54-1, 61-2: překreslení bez změny modelu nesestavuje kresbu', () => {
  it.fails('revize 54-1: pohyb myši, posun a zoom nesestaví kresbu půdorysu (ani s trasováním)', () => {
    const s = houseSession();
    s.screen = { ...s.screen, trace: { ...s.screen.trace, on: true } };
    const plan = attachPlan(s);
    const before = { ...drawStats(s) };
    for (let i = 0; i < MOVES; i++) plan.controller.move(at(100 + i * 5, 200 + i * 3));
    plan.controller.down({ ...at(300, 300), button: 1 });
    for (let i = 0; i < 20; i++) plan.controller.move(at(300 + i * 4, 300 + i * 2));
    plan.controller.up({ ...at(380, 340), button: 1 });
    for (let i = 0; i < 20; i++) plan.controller.wheel(400, 400, i % 2 ? 120 : -120);
    expect(drawStats(s).view - before.view).toBe(0);
    expect(plan.ctx.calls['stroke']).toBeGreaterThan(MOVES);
  });

  it.fails('revize 61-2: pohyb myši v půdorysu ani v okně řezu nesestaví kresbu řezu', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const sec = attachSection(s, houseSection(s.model));
    const before = { ...drawStats(s) };
    for (let i = 0; i < MOVES; i++) plan.controller.move(at(100 + i * 5, 200 + i * 3));
    for (let i = 0; i < MOVES; i++) {
      sec.input.move({ x: 100 + i * 5, y: 200 + i * 3 }, false, false);
      sec.paint();
    }
    sec.v.zoomAt({ x: 400, y: 400 }, 1.15);
    sec.paint();
    expect(drawStats(s).section - before.section).toBe(0);
    expect(drawStats(s).view - before.view).toBe(0);
  });

  // Výchozí stav 2026-12-03 (před mezipamětí): 100 pohybů = 100 sestavení půdorysu + 100 sestavení řezu, 11,1 s.
  it('revize 45-2: 100 pohybů myši s otevřeným půdorysem a řezem (výchozí měření, zatím bez limitu)', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    attachSection(s, houseSection(s.model));
    const before = { ...drawStats(s) };
    for (let i = 0; i < MOVES; i++) plan.controller.move(at(100 + i * 5, 200 + i * 3));
    expect(drawStats(s).view - before.view).toBe(MOVES);
    expect(drawStats(s).section - before.section).toBe(MOVES);
  });
});
