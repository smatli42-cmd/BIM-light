// Testovací scéna k připomínkám uživatele ke grafickému rozhraní (2026-11-30): karta prvku po najetí myší
// u všech druhů prvků, aktivní ikony při najetí myší, malá tlačítka Zobrazení v okně, nižší záhlaví 3D okna.
import { HOUSE } from './house.ts';
import { sheetsScene } from './scenes-vykresy-v2.ts';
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

/** Revize rozhraní R5 (?flags=rozhrani-infobox): info box pro pohled, výkres a razítko. */
export const INFOBOX_SCENE: Sample = {
  key: 'rozhrani-infobox',
  title: 'Rozhraní R5 – info box pohledu, výkresu a razítka',
  kind: 'scena',
  date: '2026-12-18',
  description:
    'Dům s výkresy (vymyšlené údaje). S ?flags=rozhrani-infobox: bez výběru ukáže info box vlevo nastavení ' +
    'pohledu ve skupinách – Pohled (sada, měřítko, výška řezu, fáze, Uložit jako pohled), Vrstvy a kóty ' +
    '(i Nastavení kót), Co jde vybrat, Popsat najednou a Kontrola; skupina se rozbalí klikem na hlavičku. ' +
    'Vyber stěnu – info box ukáže její vlastnosti a karta prvku po najetí myší se odsune mimo ni. Obsah › ' +
    'Výkresy › dvojklik na D.1.1.01: list, okraje, razítko a kresby jsou v info boxu, okno výkresu nemá ' +
    'vlastní pruh vlastností; Razítko › Upravit otevře editor razítka a info box ukáže jeho velikost a pole. ' +
    'Mřížka je v nabídce ▾ u F3.',
  build: sheetsScene,
};
