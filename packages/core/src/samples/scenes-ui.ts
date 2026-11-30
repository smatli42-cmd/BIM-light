// Testovací scéna k připomínkám uživatele ke grafickému rozhraní (2026-11-30): karta prvku po najetí myší
// u všech druhů prvků, aktivní ikony při najetí myší, malá tlačítka Zobrazení v okně, nižší záhlaví 3D okna.
import { HOUSE } from './house.ts';
import type { Sample } from './types.ts';

export const UI_NOTES_SCENE: Sample = {
  key: 'ui-pripominky',
  title: 'Rozhraní – karta prvku, aktivní ikony, záhlaví 3D okna',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Ukázkový dům s okny, dveřmi, krovem a elektro značkami. Zkus: podrž myš chvíli (½ s) nad oknem, dveřmi, ' +
    'trámem krovu (2.NP), stěnou, deskou nebo zásuvkou – ukáže se karta s typem, rozměry, podlažím a stavem; ' +
    'pohyb nebo klik ji schová, vypínač „i“ je ve spodní liště a vpravo dole ve 3D. Přidej do adresy &3d: ' +
    'záhlaví 3D okna má záložky a tlačítka Zobrazit vše / výběr / Zavřít v jednom řádku, pohled, fáze a ' +
    'podlaží jsou v jedné nabídce vlevo v liště, název pohledu je štítek v rohu modelu. Najeď myší na ' +
    'zapnuté ikony (Otáčet, Persp.) – zůstanou modré, jen ztmavnou. Vyber prvek: dole ve vlastnostech jsou ' +
    'malá tlačítka Skrýt / Izolovat / Skrýt v pohledu, která se zalomí i do úzkého panelu.',
  build(c) {
    HOUSE.build(c);
  },
};
