// Test výkonu překreslování na ukázkovém domě (revize 45-2, 54-1, 61-2): hlídá počet sestavení kresby
// z modelu (deterministické), čas jen s velkou rezervou (CI běží na pomalejším stroji).
import { describe, expect, it } from 'vitest';
import { at, attachPlan, attachSection, houseSection, houseSession } from '../testing/house-session.ts';
import { drawStats, sectionDrawing, viewDrawing } from './drawings.ts';

// Pohybů myši v jednom testu; výchozí měření v docs/STAV-vykon.md je pro 100 pohybů.
const MOVES = 30;
const SLOW = { timeout: 60_000 };

describe('revize 54-1, 61-2: překreslení bez změny modelu nesestavuje kresbu', SLOW, () => {
  it('revize 54-1: pohyb myši, posun a zoom nesestaví kresbu půdorysu (ani s trasováním)', () => {
    const s = houseSession();
    s.screen = { ...s.screen, trace: { ...s.screen.trace, on: true } };
    const plan = attachPlan(s);
    const before = { ...drawStats(s) };
    for (let i = 0; i < MOVES; i++) plan.controller.move(at(100 + i * 5, 200 + i * 3));
    plan.controller.down({ ...at(300, 300), button: 1 });
    for (let i = 0; i < 10; i++) plan.controller.move(at(300 + i * 4, 300 + i * 2));
    plan.controller.up({ ...at(380, 340), button: 1 });
    for (let i = 0; i < 10; i++) plan.controller.wheel(400, 400, i % 2 ? 120 : -120);
    expect(drawStats(s).view - before.view).toBe(0);
    expect(plan.ctx.calls['stroke']).toBeGreaterThan(MOVES);
  });

  it('revize 61-2: pohyb myši v půdorysu ani v okně řezu nesestaví kresbu řezu', () => {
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

  // Výchozí stav 2026-12-03 (před mezipamětí): 100 pohybů myši = 100 sestavení půdorysu (21 ms) a 100 sestavení
  // řezu (57 ms), dohromady 11,1 s; podrobně docs/STAV-vykon.md.
  it('revize 45-2: pohyby myši s otevřeným půdorysem a řezem nesestaví žádnou kresbu', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    attachSection(s, houseSection(s.model));
    const before = { ...drawStats(s) };
    for (let i = 0; i < MOVES; i++) plan.controller.move(at(100 + i * 5, 200 + i * 3));
    expect(drawStats(s).view - before.view).toBe(0);
    expect(drawStats(s).section - before.section).toBe(0);
    // Hotovou kresbu si při pohybu myši bere jen aktivní okno; okno řezu se nepřekresluje (revize 58-1).
    expect(drawStats(s).hits - before.hits).toBe(MOVES);
  });

  it('revize 45-2: 100× hotová kresba půdorysu a řezu do 200 ms (sestavení z modelu trvalo 7,8 s)', () => {
    const s = houseSession();
    const sectionId = houseSection(s.model);
    viewDrawing(s, s.model, s.viewId);
    sectionDrawing(s, s.model, sectionId);
    const t0 = performance.now();
    for (let i = 0; i < 100; i++) {
      viewDrawing(s, s.model, s.viewId);
      sectionDrawing(s, s.model, sectionId);
    }
    expect(performance.now() - t0).toBeLessThan(200);
    expect(drawStats(s)).toMatchObject({ view: 1, section: 1 });
  });
});
