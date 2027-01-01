// Skrýt v sadě (nález z praxe 2026-12-31): prvek skrytý v sadě Studie chybí ve všech jejích pohledech, v Projektu
// zůstane. Druhý pohled má jinou zeď skrytou ručně – jde ji jedním klikem uložit do sady. Jen příkazy.
import { ABOVE_CUT_SCENE } from './scenes-cara-nad-rezem.ts';
import type { Sample } from './types.ts';

export const SET_HIDDEN_SCENE: Sample = {
  key: 'skryt-v-sade',
  title: 'Skrýt v sadě: co je skryté, platí ve všech jejích pohledech',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Sada Studie skrývá trámy, v Projektu jsou vidět. Zkus: 1) pracovní okno 1.NP je ve Studii – nahoře Sada ▾ › ' +
    'Projekt, trámy se objeví; zpět na Studii zase zmizí. 2) Obsah › Pohledy › „Ručně skrytá zeď“: Sada ▾ › Uložit ' +
    'skryté do sady (1) – zeď zmizí i v pohledu „Druhý pohled ve Studii“. 3) V info boxu › Zobrazení v okně rozbal ' +
    '„Skrývá sada Studie“ a u prvku dej Odkrýt. 4) Vyber zeď a dej Skrýt v sadě.',
  build(c) {
    ABOVE_CUT_SCENE.build(c);
    const style = (name: string) => Object.values(c.model.display.styles).find((s) => s.name === name)?.id;
    const studie = style('Studie');
    const projekt = style('Projekt');
    if (!studie || !projekt) return;
    c.run('view.setStyle', { viewId: c.viewId, styleId: studie });
    const all = Object.values(c.model.elements);
    const beams = all.filter((e) => e.category === 'beam').map((e) => e.id);
    c.run('style.hideElements', { styleId: studie, elementIds: beams });
    const view = (name: string, styleId: string) =>
      c.run('view.create', { storeyId: c.storeyId, styleId, name, scale: 50 })[0] as string;
    const manual = view('Ručně skrytá zeď', studie);
    const wall = all.find((e) => e.category === 'wall');
    if (wall) c.run('view.hideElements', { viewId: manual, elementIds: [wall.id] });
    view('Druhý pohled ve Studii', studie);
    view('Pohled v Projektu', projekt);
  },
};
