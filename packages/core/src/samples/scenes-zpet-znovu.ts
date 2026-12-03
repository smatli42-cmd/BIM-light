// Testovací scéna ke kolu 4 oprav z revize (2026-12-03): Zpět / Znovu jednou metodou sezení – hranice
// v úpravách skupiny a v dialozích, krok zpět v řetězu stěn, úprava více stěn jedním krokem.
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const UNDO_SCENE: Sample = {
  key: 'zpet-znovu',
  title: 'Zpět / Znovu – úpravy skupiny, dialogy, řetěz stěn, více stěn najednou (opravy z revize, kolo 4)',
  kind: 'scena',
  date: '2026-12-03',
  description:
    'Místnost 9 × 6 m s oknem, uvnitř tři příčky a vpravo skupina „Jádro“ ze dvou stěn. Zkus: 1) Vyber ' +
    'rámečkem tři příčky, v info boxu přepiš Tloušťku na 150 – jedno Ctrl+Z vrátí všechny tři (dřív tři ' +
    'kroky). 2) Klikni na skupinu Jádro → Upravit skupinu: tlačítko Zpět je hned šedé a Ctrl+Z nic nevrátí; ' +
    'posuň stěnu skupiny, Ctrl+Z vrátí jen tento posun. Zrušit vrátí stav při vstupu, Hotovo udělá z úprav ' +
    'jeden krok. 3) Klikni na okno → záložka Typ → Upravit typ v editoru: Ctrl+Z hned po otevření nic neudělá ' +
    '(dřív vrátilo poslední krok ve výkresu); totéž Nastavení → Priority spojování. 4) Nástroj Stěna (W): ' +
    'nakresli řetěz tří stěn a uprostřed zmáčkni Ctrl+Z nebo Backspace – zmizí poslední stěna řetězu a řetěz ' +
    'pokračuje z konce předchozí; Ctrl+Y ji nevrátí. 5) Rozkresli obrys desky (D) a zmáčkni Ctrl+Z – vrátí ' +
    'se poslední krok a rozdělaný obrys se zruší.',
  build(c) {
    const [, , bottom] = rect(c, 'Zdivo 300', 9000, 6000);
    c.run('window.place', { wallId: bottom, template: 'okno-2k', center: vec(2500, 0) });
    const partition = { typeId: c.type('Příčka 125') };
    for (const x of [1500, 3000, 4500]) c.line(vec(x, 1500), vec(x, 4500), partition);
    const a = c.line(vec(6500, 1500), vec(8000, 1500), partition);
    const b = c.line(vec(8000, 1500), vec(8000, 3500), partition);
    c.run('group.create', { memberIds: [a, b], name: 'Jádro' });
  },
};
