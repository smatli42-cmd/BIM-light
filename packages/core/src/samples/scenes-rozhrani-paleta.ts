// Paleta C podle schválené makety (navrh-revize-rozhrani R3, přepínač rozhrani-paleta): dům s výkresy,
// výkresem místnosti a razítky – ať jde jedna paleta zkusit v půdorysu, na výkrese, v razítku i v Editoru 2D.
import { sheetsScene } from './scenes-vykresy-v2.ts';
import type { Sample } from './types.ts';

export const PALETTE_C_SCENE: Sample = {
  key: 'paleta-c',
  title: 'Paleta nástrojů (R3) – skupiny, sbalení, Nábytek v paletě, výkres a razítko',
  kind: 'scena',
  date: '2026-12-18',
  description:
    'Ukázkový dům s výkresy (přepínač rozhrani-paleta). Paleta vlevo má jeden sloupec a skupiny Modelovat, ' +
    'Dokumentovat a Kreslit 2D. Zmenši výšku okna: příbuzné nástroje se zespodu slučují pod jednu ikonu ' +
    's trojúhelníčkem (Kóta, Popis, Čára…), v nízkém okně celá skupina pod jedno tlačítko. Klik na sloučenou ' +
    'ikonu zapne první nástroj a ukáže nabídku. Nábytek je v paletě (Skříň na míru, Předmět, Knihovna ' +
    'nábytku…), ne v horní liště. Otevři výkres z Obsahu › Výkresy: paleta má Výběr, Na výkres (pohled, výkaz, ' +
    'kóta, popis) a Kreslit 2D; lišta uvnitř papíru zmizela. Stejná paleta je v editoru razítka a v Editoru 2D.',
  build: sheetsScene,
};
