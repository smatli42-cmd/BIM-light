// AI scénář stylů jako sad (návrh šablon a pohledů 6, etapa SP1; základy 6, 15, 27): „Udělej styl Pro statika
// z Projektu bez nábytku a elektra, v přepínači hned za Projekt, bourací práce jako výchozí fáze; pak ho
// smaž a jeho pohledy převeď na Projekt“ – AI to udělá stejnými příkazy jako uživatel v okně Nastavení zobrazení.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Summary {
  id: string;
  name: string;
  order: number;
  presetOf: string | null;
  layerCombination: { id: string; name: string; visible: string[]; hidden: string[] };
  phaseFilter: { id: string; name: string } | null;
  usedBy: { count: number; views: string[] };
}
interface ViewInfo {
  style: { name: string };
  layers: { id: string; name: string }[];
  phaseFilters: { id: string; name: string }[];
  phaseFilter: string | null;
}

describe('AI scénář: styly jako sady (SP1)', () => {
  it('navrh-sablony-pohledy / část 6: styl Pro statika z předlohy, vrstvy, pořadí, fáze, pohled, smazání s náhradou', () => {
    const c = start();
    const all = () => c.ai.call<{ styles: Summary[] }>('style.summary').styles;
    const id = (name: string) => must(all().find((s) => s.name === name)).id;
    const view = () => c.ai.call<ViewInfo>('view.info', { viewId: c.viewId });

    // 1. Nový styl z tovární předlohy Projekt.
    const [styleId] = c.ai.call<string[]>('style.create', { name: 'Pro statika', preset: 'project' });
    let s = c.ai.call<Summary>('style.summary', { styleId });
    expect(s).toMatchObject({
      name: 'Pro statika',
      presetOf: 'project',
      layerCombination: { name: 'Pro statika' },
    });

    // 2. Bez nábytku a elektra – úprava kombinace vrstev stylu.
    const layer = (name: string) => must(view().layers.find((l) => l.name === name)).id;
    c.ai.call('layerCombination.setStates', {
      combinationId: s.layerCombination.id,
      states: { [layer('Nábytek')]: { visible: false }, [layer('Elektro')]: { visible: false } },
    });

    // 3. V přepínači hned za Projekt, výchozí fáze bourací práce.
    const demolition = must(view().phaseFilters.find((f) => /bourací/.test(f.name)));
    c.ai.call('style.setOptions', { styleId, order: 2, phaseFilterId: demolition.id });
    expect(all().map((x) => x.name)).toEqual(['Studie', 'Projekt', 'Pro statika', 'Elektro', 'Nábytek']);
    s = c.ai.call<Summary>('style.summary', { styleId });
    expect(s.layerCombination.hidden).toEqual(expect.arrayContaining(['Nábytek', 'Elektro']));
    expect(s.phaseFilter?.id).toBe(demolition.id);

    // 4. Pohled se stylem převezme výchozí fázi stylu; style.summary ho počítá.
    c.ai.call('view.setStyle', { viewId: c.viewId, styleId });
    expect(view().phaseFilter).toBe(demolition.id);
    expect(c.ai.call<Summary>('style.summary', { styleId }).usedBy.views).toEqual([c.viewId]);

    // 5. Smazat s náhradou: pohled přejde na Projekt, vlastní kombinace zmizí.
    c.ai.call('style.delete', { styleId, replaceWith: id('Projekt') });
    expect(view().style.name).toBe('Projekt');
    expect(view().phaseFilter).toBeNull();
    expect(all().map((x) => x.name)).toEqual(['Studie', 'Projekt', 'Elektro', 'Nábytek']);
  });
});
