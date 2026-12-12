// SP2 – uložené pohledy (návrh šablon a pohledů 3): pohled s úpravami nad stylem (skrytá vrstva, pravidlo jen
// pro pohled, položka kresby) vedle pohledu zamčeného „přesně podle stylu“, ve složkách. Jen příkazy.
// Ovládání pohledů jako v Revitu (návrh ovládání pohledů, ?flags=pohledy-ovladani): scéna pohledy-ovladani.
import { ABOVE_CUT_SCENE } from './scenes-cara-nad-rezem.ts';
import type { Sample, SampleContext } from './types.ts';

const byName = <T extends { id: string; name: string }>(rec: Readonly<Record<string, T>>, name: string) =>
  Object.values(rec).find((x) => x.name === name)?.id;

/** Uložené pohledy domu: upravený a zamčený ve složce Půdorysy DSP, studie ve složce Studie. */
export function savedViewsWithOverrides(c: SampleContext): void {
  const d = c.model.display;
  const projekt = byName(d.styles, 'Projekt');
  const studie = byName(d.styles, 'Studie');
  if (!projekt || !studie) return;
  const view = (name: string, styleId: string) =>
    c.run('view.create', { storeyId: c.storeyId, styleId, name })[0] as string;
  const edited = view('Půdorys 1.NP – s úpravami', projekt);
  const locked = view('Půdorys 1.NP – podle stylu', projekt);
  const study = view('Půdorys 1.NP – studie', studie);
  c.run('view.setMany', { viewIds: [edited, locked], folder: 'Půdorysy DSP', scale: 50 });
  c.run('view.setFolder', { viewIds: [study], folder: 'Studie' });
  const [rule] = c.run('rule.create', {
    name: 'Trámy červeně',
    conditions: [{ property: 'category', op: 'eq', value: 'beam' }],
    effect: { lineColor: '#c62828' },
  });
  c.run('view.setRules', { viewId: edited, ruleIds: [rule] });
  const furniture = byName(d.layers, 'Nábytek');
  if (furniture) c.run('view.setLayerState', { viewId: edited, layerId: furniture, visible: false });
  c.run('display.setItems', { viewId: edited, items: { 'window.planHardware': { visible: true } } });
  c.run('view.setLock', { viewId: locked, locked: true });
}

export const SAVED_VIEWS_SCENE: Sample = {
  key: 'pohledy-upravy',
  title: 'Uložené pohledy – úpravy a zámek',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Dům 8 × 6 m se třemi uloženými pohledy ve složkách (Obsah › Pohledy, filtr „Všechny sady“). „S úpravami“ ' +
    'má ● 3: skrytý Nábytek, pravidlo jen pro pohled „Trámy červeně“ a kování oken; „Podle stylu“ je 🔒 ' +
    'zamčený. Zkus: klik vybere pohled, dvojklik ho otevře (záložka má ●). Pod seznamem výčet úprav – ↺ vrátí ' +
    'jednu, ↥ ji uloží do stylu Projekt (zamčený pohled ji hned převezme). V Nastavení zobrazení změň styl ' +
    'Projekt – změna se propíše do obou pohledů. Zaškrtni pohledy pro hromadné změny nebo Přenést úpravy.',
  build(c) {
    ABOVE_CUT_SCENE.build(c);
    savedViewsWithOverrides(c);
    const projekt = byName(c.model.display.styles, 'Projekt');
    if (projekt) c.run('view.setStyle', { viewId: c.viewId, styleId: projekt });
  },
};

export const VIEW_CONTROLS_SCENE: Sample = {
  key: 'pohledy-ovladani',
  title: 'Uložené pohledy – ovládání jako v Revitu',
  kind: 'scena',
  date: '2026-12-12',
  description:
    'Dům se dvěma uloženými pohledy (Obsah › Pohledy); „Výkres 1.NP“ je umístěný na výkresu. S přepínačem ' +
    '?flags=pohledy-ovladani zkus: + Nový pohled z okna (kopie toho, co vidíš, hned otevřená, přepiš název), ' +
    'v panelu Vrstvy skryj Nábytek – úprava jde do pohledu (● 1); ← Pracovní okno 1.NP v pruhu nad výkresem; ' +
    'klik na pohled ho otevře; ⋯ nebo pravé tlačítko: Duplikovat, Přejmenovat, Smazat (u Výkresu 1.NP se zeptá).',
  build(c) {
    ABOVE_CUT_SCENE.build(c);
    const d = c.model.display;
    const projekt = byName(d.styles, 'Projekt');
    const studie = byName(d.styles, 'Studie');
    if (!projekt || !studie) return;
    const drawing = c.run('view.create', { storeyId: c.storeyId, styleId: projekt, name: 'Výkres 1.NP' })[0];
    c.run('view.create', { storeyId: c.storeyId, styleId: studie, name: 'Studie 1.NP', scale: 100 });
    c.run('view.setMany', { viewIds: [drawing], folder: 'Půdorysy', scale: 50 });
    c.run('sheet.place', { source: { kind: 'view', id: drawing } });
  },
};
