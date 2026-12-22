// Texty panelu trámů (maketa panelu trámů, část 1 a 5): názvy prvků na dlaždicích, metody umístění a věty,
// které stavový řádek řekne při najetí na pole. Slovo „role“ se v panelu nepoužívá (volba uživatele).
import { BEAM_ROLE_NAMES, type BeamHAlign, type BeamRole, type BeamVAlign } from '@bim-light/core';
import type { BeamMethod, BeamPlane } from '../../session/beam-place-defaults.ts';
import type { FieldHint } from '../field-picture/active-field.ts';

/** Krátké názvy na dlaždice. */
export const SHORT_NAMES: Readonly<Record<BeamRole, string>> = {
  ...BEAM_ROLE_NAMES,
  hip: 'Nárožní',
  valley: 'Úžlabní',
  beam: 'Trám',
};

export const V_TEXT: Readonly<Record<BeamVAlign, string>> = {
  top: 'horní líc',
  center: 'střed',
  bottom: 'spodní líc',
};
export const H_TEXT: Readonly<Record<BeamHAlign, string>> = {
  left: 'levý bok',
  center: 'střed',
  right: 'pravý bok',
};

export const PLANE_TEXT: Readonly<Record<BeamPlane, string>> = {
  plan: 'půdorys',
  section: 'okno řezu',
  '3d': '3D okno',
};

interface MethodText {
  /** Název na dlaždici, celý název a co se kliká. */
  readonly tile: string;
  readonly name: string;
  readonly how: string;
  /** Čárová ikona 20 × 20. */
  readonly icon: string;
}

export const METHOD_TEXT: Readonly<Record<BeamMethod, MethodText>> = {
  line: {
    tile: 'Dva body',
    name: 'Dva body',
    how: 'Klikni začátek a konec osy.',
    icon: 'M4 16 16 5M4 16h.01M16 5h.01',
  },
  cross: {
    tile: 'Průřez',
    name: 'Průřez kliknutím v řezu',
    how: 'V okně řezu klikni polohu průřezu.',
    icon: 'M3 10h14M7 6h6v8H7zM7 6l6 8M13 6l-6 8',
  },
  wall: {
    tile: 'Na zeď',
    name: 'Na zeď (koruna zdi)',
    how: 'Klikni na zeď; pozednice se položí po celé délce koruny.',
    icon: 'M3 12h14v5H3zM6 8h8v4H6z',
  },
  post: {
    tile: 'Sloupek',
    name: 'Sloupek bodem',
    how: 'Klikni místo sloupku; vršek se připojí k vaznici.',
    icon: 'M10 4v13M4 17h12M10 4h.01',
  },
  brace: {
    tile: 'Pásek',
    name: 'Pásek mezi sloupkem a vaznicí',
    how: 'Klikni na sloupek a pak na vaznici.',
    icon: 'M6 3v14M3 5h14M6 13l7-8',
  },
  collar: {
    tile: 'Kleština',
    name: 'Párová kleština mezi krokvemi',
    how: 'Klikni na krokev; kleštiny se vloží ke krokvi i k protější.',
    icon: 'M3 16 10 4l7 12M6 11h8M6 13h8',
  },
  trimmer: {
    tile: 'Výměna',
    name: 'Výměna mezi krokvemi',
    how: 'Klikni dvě sousední krokve.',
    icon: 'M5 3v14M15 3v14M5 10h10',
  },
  rafter: {
    tile: 'Do střechy',
    name: 'Krokev klikem do střechy',
    how: 'Klikni do roviny střechy; krokev se položí od okapu k hřebeni.',
    icon: 'M3 15 10 5l7 10M10 5v0M7 9.3l-3 4.5',
  },
};

/** Klíče polí = data-k řádku; části klíče jsou míry na obrázku (data-d). */
export const HELP: Readonly<Record<string, FieldHint>> = {
  role: ['Prvek krovu', 'Určuje výchozí průřez, kreslenou čáru a řádek v kusovníku krovu.'],
  'b h': ['Typ (průřez)', 'Šířka × výška a třída dřeva. Obrázek má skutečný poměr stran.'],
  status: ['Stav', 'Stávající, bouraný, nebo nový prvek; podle něj se kreslí a počítá výkaz.'],
  pos: ['Pozice', 'Číslo řádku v kusovníku krovu; stejné prvky mají stejnou pozici.'],
  z1: ['Výška začátku A', 'Výška osy trámu na začátku nad podlažím. Změní sklon i délku.'],
  z2: ['Výška konce B', 'Výška osy trámu na konci nad podlažím. Změní sklon i délku.'],
  pa: ['Začátek A v půdorysu', 'Souřadnice začátku osy; totéž jako tažení úchopu v kresbě.'],
  pb: ['Konec B v půdorysu', 'Souřadnice konce osy; totéž jako tažení úchopu v kresbě.'],
  len: ['Délka osy', 'Vychází z polohy a výšek konců; délka řeziva je v Zakončení.'],
  cut: ['Délka řeziva', 'Délka trámu i se zakončením konců – podle ní se řeže a počítá kusovník.'],
  slope: ['Sklon', 'Úhel osy od vodorovné; vychází z výšek konců.'],
  cutA: ['Zakončení začátku A', 'Jak je trám na začátku seříznutý. Zvýrazněná hrana je řez.'],
  cutB: ['Zakončení konce B', 'Jak je trám na konci seříznutý. Zvýrazněná hrana je řez.'],
  roofCut: [
    'Zakončit podle střechy',
    'Oba konce seřízne podle střechy nad trámem: okap, štít, hřeben, nároží.',
  ],
  'v hh': [
    'Osa trámu v průřezu',
    'Bod průřezu, kterým prochází kreslená osa. Trám zůstane na místě, posune se osa.',
  ],
  v: ['Kreslená čára', 'Která čára trámu se kreslí a zadává výškou; mezerník ji při kreslení přepne.'],
  hh: ['Zarovnání vodorovně', 'Leží-li kreslená čára uprostřed trámu, nebo na jeho boku.'],
  rot: ['Natočení kolem osy', 'Otočí průřez kolem osy trámu (kladně po směru hodin při pohledu od začátku).'],
  foot: ['Výška napojení na sloupek', 'Výška spodní hrany pásku na líci sloupku od podlahy.'],
  angle: ['Úhel pásku', 'Úhel pásku od vodorovné; s výškou napojení určí místo spoje s vaznicí.'],
  bside: ['Strana po vaznici', 'Na kterou stranu od sloupku pásek běží.'],
  cz: ['Výška osy kleštin', 'Výška osy dvojice kleštin nad podlažím.'],
  along: [
    'Poloha plné vazby',
    'Vzdálenost vazby od začátku hřebene; posune všechny trámy vazby a zamkne je.',
  ],
  dz: ['Svislý posun plné vazby', 'Posune celou vazbu nahoru, se záporným číslem dolů, a zamkne ji.'],
  spacing: ['Rozteč kopií', 'Vzdálenost os sousedních kopií.'],
  count: ['Počet kopií', 'Kolik kopií přibude vedle vybraných prvků.'],
  dir: ['Směr kopií', 'Kolmo na vybraný trám nebo podél os X a Y.'],
};
