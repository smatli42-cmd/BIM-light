// Starší testovací scény řezů (2026-11-28) přesunuté z `scenes.ts` kvůli velikosti souboru (základ 33):
// popis skladby v řezu a úchopy v řezu. Jen příkazy.
import { vec } from '../geometry/index.ts';
import { HOUSE } from './house.ts';
import type { Sample } from './types.ts';

export const COMPOSITION_TAG_SCENE: Sample = {
  key: 'popis-skladeb',
  title: 'Popis skladby v řezu',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Ukázkový dům, Řez A (Obsah → Projekt → Řezy → Řez A) má čtyři popisy skladby: obvodová stěna 1.NP (S3), ' +
    'strop nad 1.NP (D1), podlaha (P1, číslované vrstvy) a střecha (R1 – čára kolmo k rovině střechy, ' +
    'vrstvy od krytiny k SDK). Odkazová čára protne konstrukci kolmo, lomí se, ' +
    'popiska má vždy stejný tvar – nahoře číslo konstrukce v kolečku, pod ním vrstvy „Materiál tl. 20 mm“. Zkus: nástroj Popis ' +
    'skladby v paletě (vedle Výškové kóty) → v okně řezu klik do řezané stěny, desky nebo střechy, další kliky = ' +
    'lomy čáry (první vždy kolmo), dvojklik / Enter dokončí, Esc ubere bod. Klik na popis ho vybere, tažení ' +
    'kolečka ho posune, Del smaže. V info boxu: kolečko, název typu, tloušťky, číslování, obrácené pořadí, ' +
    'strana a zarovnání řádků, zámek. Změň skladbu (Editor typů) – popis se hned přepíše.',
  build(c) {
    HOUSE.build(c);
  },
};

export const SECTION_GRIPS_SCENE: Sample = {
  key: 'rezy-uchopy',
  title: 'Úchopy v řezu – výška stěny, poloha stropu, parapet okna',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Místnost 6 × 4 m s oknem a stropem nad 1.NP, Řez A napříč oknem. Zkus: Obsah → Projekt → Řezy → Řez A, ' +
    'klikni na stěnu s oknem – na horní a spodní hraně se ukážou modré trojúhelníky (úchopy). Táhni horní ' +
    'úchop: vršek se přichytí k úrovni podlaží a hranám stropu, tracker ukazuje výšku; napiš číslo a Enter, ' +
    'Esc zruší, Ctrl+Z vrátí. Vyber okno: spodní úchop mění parapet (nadpraží stojí), horní výšku okna. ' +
    'Vyber strop: tažení ho posune celý (tloušťka je podle typu). Klik na úchop a druhý klik = bez držení.',
  build(c) {
    const t = { typeId: c.type('Zdivo 300') };
    const bottom = c.line(vec(0, 0), vec(6000, 0), t);
    c.line(vec(6000, 0), vec(6000, 4000), t);
    c.line(vec(6000, 4000), vec(0, 4000), t);
    c.line(vec(0, 4000), vec(0, 0), t);
    c.run('opening.create', { wallId: bottom, offset: 2400, width: 1200, height: 1500, sill: 900 });
    const rect = { a: vec(-300, -300), b: vec(6300, 4300) };
    const slab = { storeyId: c.storeyId, typeId: c.slabType('ŽB strop 250'), rect, topOffset: 3000 };
    c.run('slab.create', slab);
    c.run('section.create', { start: vec(3000, -2000), end: vec(3000, 6000) });
  },
};
