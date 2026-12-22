// Testovací scéna panelu Vrstvy – Sloupce (docs/maketa-panel-hladin.md, přepínač panel-hladin): vymyšlený byt
// s nábytkem a stejnými stavy vrstev jako v maketě. Jen příkazy z registru.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { wallNear } from './electro-sample.ts';
import { rect } from './scene-helpers.ts';
import { cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

/** Typ výplně s rozměrem; vrátí funkci, která ho vloží do stěny na střed `at`. */
function fillType(
  c: SampleContext,
  template: string,
  name: string,
  size: { width: number; height: number; sill: number },
) {
  const [typeId] = c.run('windowType.create', { template, name });
  c.run('windowType.update', { typeId, ...size });
  return (wallId: Id, at: Vec2) => {
    const openingIds = c.run('opening.create', { wallId, center: at, ...size });
    c.run('opening.setFill', { openingIds, typeId });
  };
}

/** Řezy: A stavební přes byt, B nábytku přes skříně. */
function sections(c: SampleContext) {
  c.run('section.create', { start: vec(-1200, 1900), end: vec(10800, 1900), direction: 'left' });
  c.run('section.create', {
    start: vec(2000, 6500),
    end: vec(2000, 5200),
    direction: 'left',
    purpose: 'furniture',
    name: 'Řez skříní S1',
  });
}

/** Byt 9,6 × 6,6 m: obývací pokoj, ložnice a předsíň s okny a dveřmi. */
function flat(c: SampleContext) {
  const { storeyId } = c;
  rect(c, 'Zdivo 300', 9600, 6600);
  const inner = { typeId: c.type('Příčka 125') };
  const middle = c.line(vec(5475, 0), vec(5475, 6600), inner);
  const cross = c.line(vec(5475, 3375), vec(9600, 3375), inner);
  const window = fillType(c, 'okno-2k', 'Okno 1800 × 1500', { width: 1800, height: 1500, sill: 900 });
  const door = fillType(c, 'dvere-1k', 'Dveře 80/197', { width: 800, height: 1970, sill: 0 });
  window(wallNear(c, vec(2100, 6500)), vec(2100, 6600));
  window(wallNear(c, vec(7200, 6500)), vec(7200, 6600));
  window(wallNear(c, vec(2800, 100)), vec(2800, 0));
  door(middle, vec(5475, 2700));
  door(cross, vec(6900, 3375));
  const room = (x: number, y: number, name: string) =>
    c.run('room.create', { storeyId, point: vec(x, y), name });
  room(2900, 2300, 'Obývací pokoj');
  room(7500, 4700, 'Ložnice');
  room(7400, 1900, 'Předsíň');
}

/** Stavy vrstev z makety (docs/maketa-panel-hladin.md, část 5): styl má své, tři vrstvy mění jen pohled. */
function flatStates(c: SampleContext) {
  const layers = Object.values(c.model.display.layers);
  const states = (list: Record<string, object>) =>
    Object.fromEntries(
      layers.flatMap((l) => {
        const st = list[l.name];
        return st ? [[l.id, st]] : [];
      }),
    );
  const view = c.model.views[c.viewId];
  const style = view && c.model.display.styles[view.styleId];
  c.run('layerCombination.setStates', {
    combinationId: style?.layerCombinationId,
    states: states({
      'Stěny a sloupy': { locked: true },
      Střechy: { mode: 'hidden' },
      Situace: { mode: 'halftone' },
      Elektro: { mode: 'hidden' },
    }),
  });
  c.run('view.setLayerStates', {
    viewId: c.viewId,
    states: states({
      Okna: { mode: 'halftone' },
      Předměty: { mode: 'hidden' },
      'Výškové kóty': { mode: 'halftone' },
    }),
  });
}

export const PANEL_HLADIN_SCENE: Sample = {
  key: 'panel-hladin',
  title: 'Panel Vrstvy – Sloupce (tři ikony stavu před názvem, tažení přes sloupec)',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Byt s nábytkem, řezy, kótou a zásuvkami; Stěny a sloupy jsou zamčené, Okna a Výškové kóty šedé a ' +
    'Předměty skryté jen v tomto pohledu (modrá tečka). Otevři s ?flags=panel-hladin sekci Vrstvy a zkus: ' +
    'klik na jednu ze tří ikon stavu, tažení přes sloupec skrytých (několik vrstev jedním tahem, jeden krok ' +
    'Zpět), klik na název Nábytek (rozbalí podkategorie) a druhý klik na jeho aktivní oko (sjednotí je), klik na ' +
    'modrou tečku (vrátí vrstvu podle stylu), řádek Všechny vrstvy, hledání „řez“ a klávesy ↑ ↓ → ← 1 2 3 Z.',
  build(c) {
    flat(c);
    sections(c);
    const base = { width: 1800, height: 900, depth: 600, shelves: 1, doors: 2 };
    cabinetAt(c, vec(1500, 6300), { ...base, mark: 'S1' });
    cabinetAt(c, vec(8300, 6300), { ...base, height: 2100, mark: 'S2' });
    const place = (template: string, x: number, y: number) =>
      c.run('item.place', { template, storeyId: c.storeyId, point: vec(x, y) });
    place('table', 3000, 3600);
    place('armchair', 1200, 1200);
    place('bed', 7400, 4800);
    for (const y of [1500, 4500])
      c.run('electro.create', { typeId: 'et-socket', wallId: wallNear(c, vec(350, y)), point: vec(350, y) });
    c.run('planLevelDim.create', { storeyId: c.storeyId, viewId: c.viewId, point: vec(4200, 1500) });
    const [west, east] = [0, 9600].map((x) =>
      Object.values(c.model.elements).find(
        (w) => w.category === 'wall' && w.path.start.x === x && w.path.end.x === x,
      ),
    );
    if (west && east)
      c.run('dimension.create', {
        viewId: c.viewId,
        kind: 'linear',
        refs: [
          { wallId: west.id, face: 'ref' },
          { wallId: east.id, face: 'ref' },
        ],
        offset: -4200,
      });
    flatStates(c);
  },
};
