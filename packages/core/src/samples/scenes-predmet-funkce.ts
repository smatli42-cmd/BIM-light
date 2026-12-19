// Testovací scéna jednotného předmětu J4 „funkce jako data“ (docs/navrh-jednotny-predmet.md, akceptační list
// docs/STAV-predmet.md): kancelář se dvěma stoly, v desce každého blok zásuvek (předmět s funkcí el. přístroj),
// dvě zásuvky na stěně. Pohled ve stylu Elektro kreslí ČSN značky v barvě skupiny, legenda elektro je sečte
// (Ks 4, výšky 300 / 750, Umístění stěna, nábytek). Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const PREDMET_FUNKCE_SCENE: Sample = {
  key: 'predmet-funkce',
  title: 'Jednotný předmět J4 – blok zásuvek ve stole v legendě elektro, filtr přístrojů v nábytku',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Pohled je ve stylu Elektro: bloky zásuvek v deskách stolů mají ČSN značku zásuvky s výškou +750, ' +
    'zásuvky na stěně +300 nemají popisek (výchozí výška). Otevři výkaz Legenda elektro – jeden řádek ' +
    'El. zásuvka, Ks 4, Výška 300 / 750, Umístění „stěna, nábytek (…)“. Zkus: v Nastavení zobrazení stylu ' +
    'Elektro vypni položku Přístroje v nábytku – značky v nábytku zmizí, zásuvky na stěně zůstanou. Klikni ' +
    'na blok zásuvek a v typu změň funkci na kování – zmizí z legendy, Ctrl+Z ho vrátí.',
  build(c) {
    const [left] = c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(0, 4000), vec(6000, 4000), vec(6000, 0)],
      closed: true,
    });
    for (const x of [1500, 4000]) {
      c.run('cabinet.createTable', {
        storeyId: c.storeyId,
        point: vec(x, 1500),
        ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
      });
      c.run('item.place', { template: 'powerBlock', storeyId: c.storeyId, point: vec(x + 800, 1500 + 715) });
    }
    for (const y of [1000, 3000])
      c.run('electro.create', { typeId: 'et-socket', wallId: left, point: vec(0, y) });
    const style = Object.values(c.model.display.styles).find((s) => s.name === 'Elektro');
    c.run('view.setStyle', { viewId: c.viewId, styleId: style?.id });
    c.run('schedule.create', { source: 'electro-legend', name: 'Legenda elektro' });
  },
};
