// Testovací scéna dočasných kót nábytku (pokyn uživatele 2026-12-22 „chci je všude“; STAV-interier, Dočasné kóty
// nábytku): v jedné místnosti kus od každého druhu – linka jako sestava s dřezem a troubou, lednice, stůl na míru
// s tiskárnou, natočená skříň a křeslo, pohovka, postel, WC, umyvadlo a stolek z vlastní šablony. Vymyšlené rozměry.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { COFFEE_TABLE } from './item-template-defs.ts';
import type { Sample, SampleContext } from './types.ts';

/** Linka u horní stěny (líc y = 6 700): tři skříňky s deskou, dřez na desce, trouba v přihrádce. */
function kitchen(c: SampleContext) {
  const ids = [1000, 1600, 2200].map(
    (x) =>
      c.run('cabinet.create', {
        storeyId: c.storeyId,
        point: vec(x, 6100),
        ...{ width: 600, height: 870, depth: 600, plinth: 100, name: 'Kuchyňská' },
      })[0] as Id,
  );
  const oven = ids[1] as Id;
  c.run('cabinet.splitSpace', { cabinetId: oven, path: [], dir: 'rows' });
  c.run('cabinet.setSpaceSize', { cabinetId: oven, path: [0], size: 590 });
  c.run('worktop.create', { cabinetIds: ids });
  c.run('assembly.create', { memberIds: ids, name: 'Kuchyňská linka' });
  c.run('item.place', { template: 'sink', storeyId: c.storeyId, point: vec(1300, 6640) });
  c.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: oven } });
}

/** Stůl na míru s tiskárnou na desce a skříň natočená o 20°. */
function office(c: SampleContext) {
  c.run('cabinet.createTable', {
    storeyId: c.storeyId,
    point: vec(5200, 4100),
    ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
  });
  const printer = { template: 'printer', storeyId: c.storeyId, point: vec(5700, 4750) };
  c.run('item.place', { ...printer, mount: { kind: 'face' } });
  c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(2700, 3700),
    angle: 20,
    ...{ width: 1000, height: 2000, depth: 450, plinth: 80, name: 'Skříň natočená' },
  });
}

export const TEMP_DIMS_SCENE: Sample = {
  key: 'docasne-koty',
  title: 'Dočasné kóty nábytku – odstupy u každého kusu, přepis čísla ho posune',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Kus od každého druhu nábytku. Zkus: klikni na pohovku, židli, skříň nebo postel – ukážou se odstupy ' +
    'k nejbližší stěně nebo sousednímu nábytku; klikni na číslo, napiš nové a Enter – kus se posune, soused ' +
    'stojí (0 = přirazit). Natočená skříň a křeslo měří kolmo na své strany. Klik na linku měří celou sestavu, ' +
    'Tab a klik jen jednu skříňku. Tiskárna na stole a dřez měří k hranám desky. Kóty jsou vidět i při tažení ' +
    'a při vkládání nástrojem Předmět a Skříň. Vypínač: ?flags=docasne-koty.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(10000, 0), vec(10000, 7000), vec(0, 7000)],
      closed: true,
    });
    kitchen(c);
    office(c);
    const at = (x: number, y: number, rotation = 0) => ({
      storeyId: c.storeyId,
      point: vec(x, y),
      rotation,
    });
    c.run('item.place', { template: 'fridge', ...at(3400, 6700) });
    c.run('item.place', { template: 'sofa', ...at(5200, 300, 180) });
    c.run('item.place', { template: 'coffeeTable', ...at(5200, 1700, 180) });
    c.run('item.place', { template: 'armchair', ...at(7400, 2300, -60) });
    c.run('item.place', { template: 'chair', ...at(5700, 3500, 180) });
    c.run('item.place', { template: 'bed', ...at(9700, 5200, -90) });
    c.run('item.place', { template: 'nightstand', ...at(9700, 3900, -90) });
    c.run('item.place', { template: 'wc', ...at(300, 1100, 90) });
    c.run('item.place', { template: 'washbasin', ...at(300, 2300, 90) });
    const [template] = c.run('itemTemplate.create', { definition: COFFEE_TABLE });
    c.run('item.place', { template, ...at(2300, 2000) });
  },
};
