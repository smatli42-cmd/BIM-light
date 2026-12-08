// Testovací scéna dělení ploch (návrh `docs/navrh-deleni-ploch.md`, etapa D1): koupelna, kde stěna A je
// příklad uživatele (2 × 2, tři pole sloučená do L s obkladem, čtvrté mozaika), stěna B pás obkladu
// rozdělený svisle a vodorovně s pásem mozaiky a stěna C čtverec mozaiky v obkladu. Data vymyšlená.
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
    '› typ, m², Rozdělit Svisle / Vodorovně / n × m, Zrušit dělení), Shift+klik přidá další díl → Sloučit; ' +
    'pravé tlačítko na dílu = totéž v menu. Vlevo Dělit (X): klik do dílu = čára přes díl, mezerník = směr, ' +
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
    'jsou nástroje (Výběr V, Dělit X, Plocha R, Počátek O, Štětec B, zámek L), nahoře štítek, který nástroj ' +
    'běží; Esc vždy vrátí Výběr. Po Dělit klik na čáru čáru vybere: kóty k okrajům ve výkresu, vpravo ' +
    'v panelu poloha a vazba (od začátku / od konce), Delete ji smaže. Klik do dílu ho vybere, panel vpravo ' +
    'ukáže typ, m², Rozdělit a Sloučit; bez výběru zóny místnosti. Levý info box místnosti zůstává.',
  build: (c) => DIVISION_SCENE.build(c),
};
