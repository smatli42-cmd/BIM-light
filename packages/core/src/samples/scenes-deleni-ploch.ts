// Testovací scéna dělení ploch (návrh `docs/navrh-deleni-ploch.md`, etapa D1): koupelna, kde stěna A je
// příklad uživatele (2 × 2, tři pole sloučená do L s obkladem, čtvrté mozaika), stěna B pás obkladu
// rozdělený svisle a vodorovně s pásem mozaiky a stěna C čtverec mozaiky v obkladu. Data vymyšlená.
import { zonesFor } from '../covering/zones.ts';
import { elevationPanels } from '../room-elevation/panels.ts';
import { richBath } from './scenes-obklad-pripominky.ts';
import type { Sample } from './types.ts';

export const DIVISION_SCENE: Sample = {
  key: 'deleni-ploch',
  title: 'Dělení ploch – mřížka 2 × 2, díl do L, dělení svisle a vodorovně',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Koupelna s děleními ploch (jako Revit Split Face / Archicad Rozdělit): stěna A rozdělená 2 × 2, tři ' +
    'pole sloučená do tvaru L s obkladem 300×600 (jeden spárořez přes celé L), čtvrté pole modrá mozaika; ' +
    'stěna B obklad rozdělený svisle 900 mm od rohu a v pruhu u rohu vodorovně – listela z mozaiky; stěna C ' +
    'čtverec mozaiky. ' +
    'Zkus: Obsah → Projekt → Výkresy obkladu → rozvinutý pohled. Klik do dílu ho vybere (panel výběru vpravo ' +
    '› typ, m², Rozdělit Svisle / Vodorovně / Šikmo / n × m, Zrušit dělení), Shift+klik přidá další díl → ' +
    'Sloučit; pravé tlačítko na dílu = totéž v menu. Vlevo Dělit svisle (X), vodorovně (Shift+X) a šikmo ' +
    '(Alt+X): klik do dílu = čára přes díl, mezerník = další směr, ' +
    'Shift = přes celou plochu; dělicí čáru jde táhnout (přichytí se).',
  build(c) {
    const { bath, mosaic, face } = richBath(c);
    const [a, b, cc] = [face(0), face(1), face(2)];
    const key = (f: typeof a) => ({ roomId: f.roomId, surface: `${f.wallId}:${f.side}` });
    // A: příklad uživatele – líc sprchy má vlastní zóny (mozaika do stropu); mřížka 2 × 2 přes celou výšku.
    c.run('covering.setZones', { ...a, zones: [{ typeId: 'cov-tiling-300x600', top: null }] });
    c.run('covering.divideGrid', { ...key(a), zone: 0, cols: 2, rows: 2 });
    c.run('covering.mergeParts', { ...key(a), parts: ['p1', 'p2', 'p3'], typeId: 'cov-tiling-300x600' });
    c.run('covering.setPart', { ...key(a), partId: 'p4', typeId: mosaic });
    // B: obklad rozdělený svisle 900 mm od rohu (díly vlevo i vpravo), v pruhu u rohu listela 1 100–1 200.
    const len = (f: typeof a) =>
      elevationPanels(c.model, bath, null, 25).find((x) => x.wallId === f.wallId && x.side === f.side)?.box
        .u1 ?? 0;
    const [, corner] = c.run('covering.divide', { ...key(b), zone: 1, dir: 'v', d: 900, from: 'start' });
    c.run('covering.divide', { ...key(b), part: corner, dir: 'h', d: 1200, from: 'floor' });
    const [, band] = c.run('covering.divide', { ...key(b), part: corner, dir: 'h', d: 1100, from: 'floor' });
    if (band) c.run('covering.setPart', { ...key(b), partId: band, typeId: mosaic });
    // C: čtverec 600 × 600 mozaiky uprostřed obkladu (Plocha = obdélník).
    const mid = Math.round(len(cc) / 2);
    c.run('covering.addRegion', { ...cc, u0: mid - 300, u1: mid + 300, v0: 300, v1: 900, typeId: mosaic });
  },
};

/** Scéna ovládání okna výkresu obkladu (návrh ovládání výkresu obkladu, etapy VO1 / VO2): stejná koupelna. */
export const ELEVATION_CONTROLS_SCENE: Sample = {
  key: 'ovladani-vykresu-obkladu',
  title: 'Výkres obkladu – nástroje v okně, výběr dělicí čáry, panel výběru vpravo',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Koupelna s děleními ploch. Zkus: Obsah → Projekt → Výkresy obkladu → rozvinutý pohled. Vlevo v okně ' +
    'jsou nástroje (Výběr V, Dělit svisle X / vodorovně Shift+X / šikmo Alt+X, Plocha R, Počátek O, ' +
    'Štětec B, zámek L), nahoře štítek, který nástroj ' +
    'běží; Esc vždy vrátí Výběr. Po Dělit klik na čáru čáru vybere: kóty k okrajům ve výkresu, vpravo ' +
    'v panelu poloha a vazba (od začátku / od konce), Delete ji smaže. Klik do dílu ho vybere, panel vpravo ' +
    'ukáže typ, m², Rozdělit a Sloučit; bez výběru zóny místnosti. Levý info box místnosti zůstává.',
  build: (c) => DIVISION_SCENE.build(c),
};

/**
 * Scéna dělení ploch D2 (návrh `docs/navrh-deleni-ploch.md`, etapa D2): stejná koupelna; stěna C má v malbě
 * šikmou čáru jako zkosení podkroví (nad ní béžová), stěna s oknem čáru obkladu vázanou na pravé ostění
 * (jde s oknem) a mozaiku od ní ke kraji. Data vymyšlená.
 */
export const SLANTED_DIVISION_SCENE: Sample = {
  key: 'deleni-sikme',
  title: 'Dělení ploch D2 – šikmá čára (podkroví), čára vázaná na okno',
  kind: 'scena',
  date: '2026-12-14',
  description:
    'Koupelna s šikmou dělicí čárou v malbě (zkosení podkroví – nad čarou béžová) a se svislou čárou obkladu ' +
    'vázanou na pravé ostění okna (mozaika od okna ke kraji). Zkus: Obsah → Projekt → Výkresy obkladu → ' +
    'rozvinutý pohled. Vlevo ikona Dělit šikmo (Alt+X): klik = první bod, druhý klik = čára protažená k hranám ' +
    'dílu; po prvním bodu napiš délku (Tab = úhel, Enter); úhel se drží po 15°. Klik na šikmou čáru ji vybere ' +
    '(vpravo body číslem, Delete smaže), tah ji posune. U svislé čáry vpravo vazba „od pravého ostění otvoru“ – ' +
    'změň šířku okna a čára jde s ním. Čára se při kreslení přichytí i ke spáře dlaždice (popisek „spára“).',
  build(c) {
    const { bath, mosaic, metro, face } = richBath(c);
    const panels = elevationPanels(c.model, bath, null, 25).filter((x) => x.wallId);
    const key = (f: { roomId: string; wallId: string; side: string }) => ({
      roomId: f.roomId,
      surface: `${f.wallId}:${f.side}`,
    });
    // C: zkosení podkroví v malbě – šikmá čára z výšky vršek − 500 vlevo do vršek − 100 vpravo.
    const cc = face(2);
    const pc = panels.find((x) => x.wallId === cc.wallId && x.side === cc.side);
    if (pc) {
      const top = pc.box.v1;
      // Buňka zóny se rozdělí na dva díly: created = [čára, dolní, horní].
      const [, , upper] = c.run('covering.divide', {
        ...key(cc),
        zone: 2,
        dir: 'free',
        a: { u: 0, v: top - 500 },
        b: { u: pc.box.u1, v: top - 100 },
      });
      if (upper) c.run('covering.setPart', { ...key(cc), partId: upper, typeId: 'cov-paint-beige' });
    }
    // Stěna s oknem: svislá čára obkladu na pravém ostění, mozaika vpravo od ní.
    const pw = panels.find((x) => x.openings.length && x.wallId && x.side);
    const o = pw?.openings[0];
    if (pw?.wallId && pw.side && o) {
      const f = { roomId: bath.id, wallId: pw.wallId, side: pw.side };
      const [, , right] = c.run('covering.divide', {
        ...key(f),
        zone: 1,
        dir: 'v',
        d: 0,
        from: `opening:${o.opening.id}:right`,
      });
      const room = c.model.rooms[bath.id];
      const zone = room ? zonesFor(room, f.wallId, f.side)[1]?.typeId : undefined;
      const typeId = zone === mosaic ? metro : mosaic;
      if (right) c.run('covering.setPart', { ...key(f), partId: right, typeId });
    }
  },
};

/**
 * Scéna dělení ploch D3 (návrh `docs/navrh-deleni-ploch.md`, etapa D3): stejná koupelna; v podlaze pás sprchy
 * 900 mm u pravého okraje mozaikou (vlastní spárořez), ve stropu pás 600 mm u severní stěny jinou úpravou.
 * Data vymyšlená.
 */
export const FLOOR_DIVISION_SCENE: Sample = {
  key: 'deleni-podlahy',
  title: 'Dělení ploch D3 – pás sprchy v podlaze, pás podhledu ve stropu',
  kind: 'scena',
  date: '2026-12-14',
  description:
    'Koupelna s rozdělenou podlahou (pás sprchy 900 mm u pravého okraje mozaikou, zbytek dlažba 600) a stropem ' +
    '(pás 600 mm u severní stěny). Zkus: v půdorysu je hranice dílu podlahy tenkou čarou a díl má vlastní ' +
    'spárořez; Obsah → Projekt → Výkresy obkladu → rozvinutý pohled – panel podlahy a stropu dole ukazuje ' +
    'díly; výkaz úprav má podlahu po typech. S ?flags=d3b (D3b) myší: vyber koupelnu (razítko) › info box › ' +
    'Povrchy › Dělit podlahu svisle / vodorovně / šikmo (mezerník = směr, Shift = přes celou podlahu, ' +
    'přichytí se na spáry a rohy); klik do dílu podlahy ve vybrané místnosti ho vybere (Shift+klik další → ' +
    'Sloučit, Delete zruší dělení). Ve výkresu obkladu jde stejně vybrat a dělit díl podlahy i stropu.',
  build(c) {
    const { bath, mosaic } = richBath(c);
    const floor = { roomId: bath.id, surface: 'floor' };
    const [, , shower] = c.run('covering.divide', { ...floor, zone: 0, dir: 'v', d: 900, from: 'end' });
    if (shower) c.run('covering.setPart', { ...floor, partId: shower, typeId: mosaic });
    const ceiling = { roomId: bath.id, surface: 'ceiling' };
    const [, strip] = c.run('covering.divide', { ...ceiling, zone: 0, dir: 'h', d: 600, from: 'floor' });
    if (strip) c.run('covering.setPart', { ...ceiling, partId: strip, typeId: 'cov-paint-beige' });
  },
};
