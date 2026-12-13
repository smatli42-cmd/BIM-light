// AI scénář – strom vrstev H1 (docs/navrh-hladiny-kategorie.md 4.8) a účel řezů (pokyn uživatele 2026-12-13):
// „skryj v pohledu značky řezů nábytku a kóty, nech výškové kóty“ → layers.tree → view.setLayerStates → kontrola.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'navrh-hladiny-kategorie 4.8';

interface Node {
  id: string;
  key: string | null;
  name: string;
  kind: string;
  parentId: string | null;
  visible: boolean;
  source: string;
  effectiveVisible: boolean;
  count: number | null;
}

describe(`AI scénář: ${P} / strom vrstev a účel řezů`, () => {
  it(`${P}: řezy podle účelu v layers.tree, skrytí uzlů v pohledu jedním krokem`, () => {
    const c = start();
    const v = { viewId: c.viewId };
    c.ai.call('section.create', { start: { x: 0, y: -1000 }, end: { x: 0, y: 1000 } });
    const [furn] = c.ai.call<string[]>('section.create', {
      start: { x: 1000, y: -1000 },
      end: { x: 1000, y: 1000 },
      purpose: 'furniture',
    });
    const tree = () => c.ai.call<Node[]>('layers.tree', v);
    const node = (key: string) => must(tree().find((n) => n.key === key));

    // Stavební řez je vidět, řez nábytku má v Projektu / Studii skrytou podkategorii (zdroj = styl).
    expect(node('ann.sectionMarks.building')).toMatchObject({ count: 1, effectiveVisible: true });
    expect(node('ann.sectionMarks.furniture')).toMatchObject({ count: 1, visible: false, source: 'style' });
    expect(node('ann.sectionMarks').count).toBe(2);
    expect(node('ann.sectionMarks').parentId).toBe(node('ann').id);

    // Kóty a celé značky řezů skrýt v pohledu, výškové kóty nechat.
    c.ai.call('view.setLayerStates', {
      ...v,
      states: {
        [node('ann.sectionMarks').id]: { visible: false },
        [node('ann.dimensions').id]: { visible: false },
      },
    });
    expect(node('ann.sectionMarks.building')).toMatchObject({ visible: true, effectiveVisible: false });
    expect(node('ann.dimensions').source).toBe('view');
    expect(node('ann.levels').effectiveVisible).toBe(true);

    // Účel řezu změní AI stejně jako info box.
    c.ai.call('section.setPurpose', { sectionIds: [furn], purpose: 'building' });
    expect(node('ann.sectionMarks.building').count).toBe(2);
    expect(node('ann.sectionMarks.furniture').count).toBe(0);

    // Řez nábytku vzniklý před ním nepokazil řadu: po změně účelu má další písmeno, AI ho může přepsat.
    type Row = { id: string; mark: string; duplicateMark: boolean };
    const row = () => must(c.ai.call<Row[]>('section.list', {}).find((r) => r.id === furn));
    expect(row().mark).toBe('B');
    c.ai.call('section.setMark', { sectionId: furn, mark: 'A' });
    expect(row()).toMatchObject({ mark: 'A', duplicateMark: true });
  });
});
