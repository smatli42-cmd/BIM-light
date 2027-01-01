// Skrýt kategorii (navrh-hladiny-kategorie 4.7, H3): pohled se skrytým krovem a sada Studie bez předmětů nábytku;
// v Projektu je vidět všechno. Zdi dvou typů na „Všechny typu…“. Jen příkazy, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const HIDE_CATEGORY_SCENE: Sample = {
  key: 'skryt-kategorii',
  title: 'Skrýt kategorii: všechny trámy jedním klikem, v pohledu nebo v celé sadě',
  kind: 'scena',
  date: '2027-01-02',
  description:
    'Dům 8 × 6 m s příčkami, třemi trámy, židlemi a skříní; pracovní okno je ve Studii. Zkus: 1) vyber trám a v info boxu › ' +
    'Zobrazení v okně dej Skrýt kategorii ▾ › V tomto pohledu › Kategorii Krov – zmizí všechny tři, v seznamu ' +
    '„Skryté kategorie“ je vrátíš. 2) Totéž v části V celé sadě Studie: trámy zmizí i v pohledu „Druhý pohled ve ' +
    'Studii“ a v řezu A, v „Pohledu v Projektu“ zůstanou. 3) Vyber příčku a zvol Všechny typu Příčka 100: nosné ' +
    'zdi zůstanou. 4) Sada Studie tu skrývá Předměty (židle) – Odkrýt je v seznamu. 5) Otevři řez A a 3D.',
  build(c) {
    const { storeyId } = c;
    rect(c, 'Zdivo 300', 8000, 6000);
    for (const x of [3000, 5500]) c.line(vec(x, 0), vec(x, 6000), { typeId: c.type('Příčka 100') });
    for (const y of [1500, 3000, 4500])
      c.run('beam.create', {
        storeyId,
        role: 'purlin',
        start: { x: 300, y, z: 2500 },
        end: { x: 7700, y, z: 2500 },
      });
    const [chair = ''] = c.run('item.place', { template: 'chair', storeyId, point: vec(1200, 2200) });
    c.run('item.place', { template: 'chair', storeyId, point: vec(2000, 2200) });
    c.run('cabinet.create', {
      storeyId,
      point: vec(6500, 5300),
      width: 800,
      height: 2000,
      depth: 600,
      doors: 2,
    });
    const style = (name: string) => Object.values(c.model.display.styles).find((s) => s.name === name)?.id;
    const studie = style('Studie');
    const projekt = style('Projekt');
    if (!studie || !projekt) return;
    c.run('view.setStyle', { viewId: c.viewId, styleId: studie });
    c.run('section.create', { start: vec(1600, -1000), end: vec(1600, 7000), styleId: studie });
    const view = (name: string, styleId: string) =>
      c.run('view.create', { storeyId, styleId, name, scale: 50 })[0] as string;
    const noBeams = view('Krov skrytý jen tady', studie);
    const beam = Object.values(c.model.elements).find((e) => e.category === 'beam');
    if (beam) c.run('view.hideCategoryOf', { viewId: noBeams, elementIds: [beam.id] });
    view('Druhý pohled ve Studii', studie);
    view('Pohled v Projektu', projekt);
    c.run('style.hideCategoryOf', { styleId: studie, elementIds: [chair] });
  },
};
