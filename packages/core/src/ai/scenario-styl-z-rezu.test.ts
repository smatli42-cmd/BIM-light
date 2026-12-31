// AI scénář „ulož zobrazení řezu jako styl a dej ho i pohledu na fasádu“ (zadání uživatele 2026-12-31): stejný
// příkaz jako Uložit jako nový styl… v okně Nastavení zobrazení a v info boxu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Summary {
  id: string;
  name: string;
  layerCombination: { hidden: string[] };
}

describe('AI scénář: styl z řezu', () => {
  it('zadání 2026-12-31 / styl z řezu 7: upravit řez, uložit styl, použít ho u fasády', () => {
    const c = start();
    const { ai } = c;
    room(c);
    const line = { start: { x: -1000, y: 2000 }, end: { x: 7000, y: 2000 } };
    const cut = must(ai.call<string[]>('section.create', line)[0]);
    const front = must(ai.call<string[]>('section.create', { ...line, kind: 'elevation' })[0]);
    const layers = ai.call<{ layers: { id: string; name: string }[] }>('view.info', {
      viewId: c.viewId,
    }).layers;
    const layer = must(layers.find((l) => l.name === 'Nábytek')).id;
    ai.call('section.setLayerStates', { sectionId: cut, states: { [layer]: { visible: false } } });

    const styleId = must(ai.call<string[]>('style.saveFromView', { viewId: cut, name: 'Řezy DPS' })[0]);
    expect(ai.model().sections[cut]).toMatchObject({ styleId, local: {} });
    const made = ai.call<Summary>('style.summary', { styleId });
    expect(made.name).toBe('Řezy DPS');
    expect(made.layerCombination.hidden).toContain('Nábytek');
    ai.call('section.update', { sectionId: front, styleId });
    expect(ai.model().sections[front]?.styleId).toBe(styleId);
  });
});
