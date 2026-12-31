// AI scénář – fáze při založení řezu a stav prvku v příkazu (návrhy 12-30 B3).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const B3 = 'návrhy 12-30 / B3';
const LINE = { start: { x: 0, y: -1000 }, end: { x: 0, y: 5000 } };

describe(`AI scénář: ${B3}`, () => {
  it(`${B3}: section.create bere fázi jako section.update, bez ní je podle stylu, neznámou odmítne`, () => {
    const c = start();
    const phase = must(
      Object.values(c.ai.model().display.overrideCombinations).find((x) => x.name === 'Fáze – bourací práce'),
    ).id;
    const [cut] = c.ai.call<string[]>('section.create', { ...LINE, phaseFilterId: phase });
    const [plain] = c.ai.call<string[]>('section.create', LINE);
    expect(c.ai.model().sections[must(cut)]?.phaseFilterId).toBe(phase);
    expect(c.ai.model().sections[must(plain)]?.phaseFilterId).toBeNull();
    expect(() => c.ai.call('section.create', { ...LINE, phaseFilterId: 'neznama' })).toThrow();
  });

  it(`${B3}: příkaz bez stavu založí nový prvek i v pohledu stávajícího stavu`, () => {
    const c = start();
    const phase = must(
      Object.values(c.ai.model().display.overrideCombinations).find(
        (x) => x.name === 'Fáze – stávající stav',
      ),
    ).id;
    c.ai.call('view.setPhaseFilter', { viewId: c.viewId, filterId: phase });
    const path = { kind: 'line', start: { x: 0, y: 0 }, end: { x: 4000, y: 0 } };
    const wall = { storeyId: c.storeyId, typeId: c.typeId, path };
    const [a] = c.ai.call<string[]>('wall.create', wall);
    const [b] = c.ai.call<string[]>('wall.create', {
      ...wall,
      path: { kind: 'line', start: { x: 0, y: 3000 }, end: { x: 4000, y: 3000 } },
      status: 'existing',
    });
    const status = (id?: string) => c.ai.model().elements[must(id)]?.status;
    expect([status(a), status(b)]).toEqual(['new', 'existing']);
  });
});
