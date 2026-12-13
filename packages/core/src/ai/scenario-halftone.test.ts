// AI scénář – stav vrstvy Šedá (etapa H1b, navrh-hladiny-kategorie): „dej v pohledu desky šedě a skryj
// sloupy“ → layers.tree → view.setLayerStates (mode) → kontrola stromu a „proč“ grafiky (element.graphics).
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-hladiny-kategorie H1b';

interface Node {
  id: string;
  key: string | null;
  mode: string;
  effectiveMode: string;
  source: string;
}

interface Why {
  why: Record<string, { level: number; source: string }>;
}

describe(`AI scénář: ${P} / stav vrstvy Normální – Šedá – Skrytá`, () => {
  it(`${P}: šedá vrstva v pohledu jedním příkazem, „proč“ ukáže vrstvu`, () => {
    const c = start();
    const [wallId] = room(c);
    const v = { viewId: c.viewId };
    const tree = () => c.ai.call<Node[]>('layers.tree', v);
    const node = (key: string) => must(tree().find((n) => n.key === key));

    c.ai.call('view.setLayerStates', {
      ...v,
      states: {
        [node('walls').id]: { mode: 'halftone' },
        [node('walls.columns').id]: { mode: 'hidden' },
      },
    });
    expect(node('walls')).toMatchObject({ mode: 'halftone', source: 'view' });
    expect(node('walls.walls')).toMatchObject({ mode: 'normal', effectiveMode: 'halftone' });
    expect(node('walls.columns').effectiveMode).toBe('hidden');

    const g = c.ai.call<Why>('element.graphics', { elementId: must(wallId), viewId: c.viewId });
    expect(g.why['lineColor']?.source).toBe('vrstva Stěny a sloupy – šedá (úprava pohledu)');

    // Stejný výsledek jako tlačítko v panelu: jedna vrstva zpět na Normální.
    c.ai.call('view.setLayerState', { ...v, layerId: node('walls').id, mode: 'normal' });
    expect(node('walls.walls').effectiveMode).toBe('normal');
  });

  it(`${P} / pokyn uživatele 2026-12-13: „ulož to jako kombinaci Kontrola stavby a vrať se k Studii“`, () => {
    const c = start();
    const v = { viewId: c.viewId };
    type Combo = { id: string; name: string; defaultOf: string[]; views: number; active?: boolean };
    type List = { combinations: Combo[]; modified: boolean };
    const list = () => c.ai.call<List>('layerCombination.list', v);
    const tree = () => c.ai.call<Node[]>('layers.tree', v);
    const slabs = must(tree().find((n) => n.key === 'slabs')).id;
    const styles = () => JSON.stringify(c.ai.call('style.summary', {}));
    const before = styles();

    c.ai.call('view.setLayerState', { ...v, layerId: slabs, mode: 'halftone' });
    expect(list().modified).toBe(true);
    const [id] = c.ai.call<string[]>('layerCombination.create', { ...v, name: 'Kontrola stavby' });
    const saved = must(list().combinations.find((x) => x.id === id));
    expect(saved).toMatchObject({ active: true, views: 1, defaultOf: [] });
    expect(list().modified).toBe(false);
    expect(styles()).toBe(before);

    // Zpět na výchozí kombinaci stylu (Studie) – šedé desky zmizí, kombinace zůstane uložená.
    c.ai.call('view.setLayerCombination', { ...v, combinationId: null });
    expect(must(tree().find((n) => n.key === 'slabs')).mode).toBe('normal');
    expect(list().combinations.find((x) => x.active)?.defaultOf.length).toBeGreaterThan(0);
  });
});
