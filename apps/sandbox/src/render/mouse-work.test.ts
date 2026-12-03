// Hlídaný test výkonu, kolo 3b (revize 52-3, 54-2, 58-1, 51-1): pohyb myši bez změny modelu nesmí znovu
// počítat nic, co se nezměnilo, a nesmí překreslit okna a panely, kterých se netýká. Hlídají se počty práce
// (počítadla jádra `workCounts`, volání plátna, oznámení panelům) – jsou deterministické; čas jen s velkou
// rezervou. Výchozí stav 2026-12-03 (před opravou) je v poznámce u každého testu a v docs/STAV-vykon.md.
import { allWalls, workCounts, workSince } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import type { Session } from '../session/session.ts';
import { setLayout } from '../session/windows.ts';
import { at, attachPlan, attachSection, houseSection, houseSession } from '../testing/house-session.ts';

const MOVES = 20;
const SLOW = { timeout: 60_000 };
type Plan = ReturnType<typeof attachPlan>;

const moves = (plan: Plan, n = MOVES) => {
  for (let i = 0; i < n; i++) plan.controller.move(at(100 + i * 9, 200 + i * 7));
};
const calls = (c: { calls: Record<string, number> }) => Object.values(c.calls).reduce((a, b) => a + b, 0);

/** Vybere stěnu podlaží, spustí Přesun a klikne základní bod – další pohyb myši ukazuje náhled příkazu. */
function startMove(s: Session, plan: Plan) {
  const wall = allWalls(s.model).find((w) => w.storeyId === s.storeyId)!;
  s.selection.set([wall.id]);
  s.setTool('move');
  plan.controller.down(at(300, 300));
  plan.controller.up(at(300, 300));
}

describe('revize 3b: pohyb myši bez změny modelu nic nepočítá znovu', SLOW, () => {
  // Před opravou: 20 pohybů = 80 sestavení geometrie stěn podlaží, 40 seznamů stěn a 80 seznamů místností.
  it.fails('revize 52-3: hledání prvku pod kurzorem nesestavuje geometrii stěn ani seznamy pro zásah', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    moves(plan, 2);
    const before = workCounts();
    moves(plan);
    expect(workSince(before)).toMatchObject({ wallGeometry: 0, selectableWalls: 0, roomPick: 0 });
  });

  // Před opravou: každé vykreslení spočítalo rozložení všech trvalých kót podlaží (v ukázkovém domě desítky).
  it.fails('revize 54-2: pohyb myši, posun a zoom s vybranou kótou nepočítají rozložení kót', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const dim = Object.values(s.model.dimensions).find((d) => d.storeyId === s.storeyId)!;
    s.selection.set([], [dim.id]);
    s.changed();
    const before = workCounts();
    moves(plan);
    plan.controller.down({ ...at(300, 300), button: 1 });
    for (let i = 0; i < 5; i++) plan.controller.move(at(300 + i * 4, 300 + i * 2));
    plan.controller.up({ ...at(320, 310), button: 1 });
    for (let i = 0; i < 5; i++) plan.controller.wheel(400, 400, i % 2 ? 120 : -120);
    expect(workSince(before).dimensionLayout).toBe(0);
  });

  // Před opravou: každý pohyb myši vykreslil obě neaktivní okna a oznámil změnu všem panelům.
  it.fails('revize 58-1: pohyb myši nevykreslí neaktivní okno ani okno řezu a neoznámí změnu panelům', () => {
    const s = houseSession();
    setLayout(s, 2);
    const plan = attachPlan(s, 0);
    const passive = attachPlan(s, 1);
    const sec = attachSection(s, houseSection(s.model), 2);
    let panels = 0;
    s.subscribe((kind?: unknown) => void (kind !== 'cursor' && panels++));
    moves(plan, 2);
    const drawn = { active: calls(plan.ctx), passive: calls(passive.ctx), sec: calls(sec.ctx) };
    panels = 0;
    moves(plan);
    expect(calls(passive.ctx) - drawn.passive).toBe(0);
    expect(calls(sec.ctx) - drawn.sec).toBe(0);
    expect(panels).toBe(0);
    // Aktivní okno se kreslí dál (kurzor, zvýraznění).
    expect(calls(plan.ctx)).toBeGreaterThan(drawn.active);
  });

  // Před opravou: náhled = celý příkaz při každém vykreslení, i když se myš nepohnula.
  it.fails(
    'revize 51-1: stejný náhled nad stejným modelem se nepočítá znovu (bez pohybu i ve stejném bodě)',
    () => {
      const s = houseSession();
      const plan = attachPlan(s);
      startMove(s, plan);
      plan.controller.move(at(420, 360));
      const before = workCounts();
      for (let i = 0; i < 5; i++) plan.paint();
      for (let i = 0; i < 5; i++) plan.controller.move(at(420, 360));
      expect(workSince(before).preview).toBe(0);
      // Jiný bod = jiné parametry = právě jeden zkušební běh.
      plan.controller.move(at(460, 380));
      expect(workSince(before).preview).toBe(1);
    },
  );
});
