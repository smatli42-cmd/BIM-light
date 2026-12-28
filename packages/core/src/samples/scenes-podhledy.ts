// Scény podhledů (návrh podhledů, etapy P1 až P3): vymyšlený byt s místnostmi pod stropem 2 800 – prázdný na zkoušku
// nástroje Podhled, hotový s řezem a obývací pokoj s úrovněmi. Rozměry obývacího pokoje jsou z makety (7,2 × 5,0 m).
import { dist, vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import type { Sample, SampleContext } from './types.ts';

/** Spodní líc stropu nad čistou podlahou (mm). */
const CLEAR = 2800;
export const [W, H] = [7200, 5000] as const;
/** Šířka chodby a koupelny, hloubka koupelny, tloušťka příčky (mm). */
const [SIDE, BATH, THIN] = [2600, 2200, 125];

export interface Flat {
  /** Severní stěna obývacího pokoje. */
  readonly north: Id;
  readonly living: Id;
  readonly bath: Id;
  readonly hall: Id;
}

/** Strop se spodním lícem 2 800 nad obdélníkem od x0 po x1, hlubokým jako obývací pokoj. */
export function ceilingSlab(c: SampleContext, x0 = -SIDE - 425, x1 = W + 300): void {
  const outline = [vec(x0, -300), vec(x1, -300), vec(x1, H + 300), vec(x0, H + 300)];
  const typeId = Object.values(c.model.slabTypes).find((t) => t.loadBearing)?.id;
  const [slabId = ''] = c.run('slab.create', { storeyId: c.storeyId, typeId, outline });
  const { bottom, top } = slabLevels(c.model, c.model.elements[slabId] as Slab);
  c.run('slab.update', { slabIds: [slabId], topOffset: CLEAR + top - bottom });
}

export function flat(c: SampleContext): Flat {
  const { storeyId } = c;
  const x0 = -SIDE - THIN;
  const outer = c.run('wall.rectangle', {
    ...{ storeyId, typeId: c.type('Zdivo 300'), a: vec(x0, 0), b: vec(W, H) },
  });
  const thin = (ax: number, ay: number, bx: number, by: number, side: 'left' | 'right') =>
    c.run('wall.create', {
      ...{ storeyId, typeId: c.type('Příčka 125'), side, autoConnect: true },
      path: { kind: 'line', start: vec(ax, ay), end: vec(bx, by) },
    })[0] ?? '';
  const middle = thin(0, 0, 0, H, 'left');
  const cross = thin(x0, BATH, -THIN, BATH, 'left');
  /** Obvodová stěna, jejíž vnitřní líc jde bodem. */
  const at = (x: number, y: number): Id =>
    outer.find((id) => {
      const w = c.model.elements[id];
      if (w?.category !== 'wall') return false;
      const { start, end } = w.path;
      return Math.abs(dist(start, vec(x, y)) + dist(vec(x, y), end) - dist(start, end)) < 1;
    }) ?? '';
  const put = (wallId: Id, template: string, x: number, y: number) =>
    c.run('window.place', { wallId, template, center: vec(x, y) });
  put(at(1900, 0), 'okno-2k', 1900, 0);
  put(at(5300, 0), 'okno-2k', 5300, 0);
  put(middle, 'dvere-1k', 0, 3900);
  put(cross, 'dvere-1k', -1400, BATH);
  put(at(x0, 3900), 'dvere-vchodove', x0, 3900);
  ceilingSlab(c);
  const room = (number: string, name: string, x: number, y: number): Id => {
    const [roomId = ''] = c.run('room.create', { storeyId, point: vec(x, y) });
    c.run('room.update', { roomId, number, name });
    return roomId;
  };
  return {
    north: at(1900, H),
    hall: room('1.01', 'Chodba', -1400, 3600),
    living: room('1.02', 'Obývací pokoj s kuchyní', 3600, 2500),
    bath: room('1.03', 'Koupelna', -1400, 1000),
  };
}

export const CEILING_BARE: Sample = {
  key: 'podhledy',
  title: 'Podhledy: byt před podhledem',
  description:
    'Tři místnosti pod stropem 2 800. V paletě zvol Podhled a klikni do obývacího pokoje: podhled vyplní její obrys, ' +
    'razítko přejde na světlou výšku 2 650. Vlastní obrys nakreslíš tažením. Jedno Zpět podhled odebere.',
  kind: 'scena',
  date: '2026-12-26',
  build: (c) => void flat(c),
};

export const CEILINGS: Sample = {
  key: 'podhledy-rovne',
  title: 'Podhledy: rovné podhledy a řez',
  description:
    'Obývací pokoj se sádrokartonem +2,650, koupelna s deskou do vlhka +2,500 a v chodbě vlastní obrys nad vstupem. ' +
    'Nástrojem Podhled klikni do místnosti a uprav výšku nebo skladbu; řez A ukazuje desku, rošt a výšku.',
  kind: 'scena',
  date: '2026-12-26',
  build(c) {
    const { living, bath } = flat(c);
    c.run('ceiling.create', { roomId: living, clearHeight: 2650 });
    c.run('ceiling.create', { roomId: bath, clearHeight: 2500, typeId: 'po2' });
    const x = -SIDE - THIN;
    c.run('ceiling.create', {
      ...{ storeyId: c.storeyId, clearHeight: 2400 },
      points: [vec(x, H - 800), vec(-THIN, H - 800), vec(-THIN, H), vec(x, H)],
    });
    // Detail v měřítku 1:20 ve stylu Projekt: deska, CD profily, závěsy a výška v rámečku.
    const style = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
    c.run('section.create', {
      ...{ start: vec(x - 800, H - 400), end: vec(W + 800, H - 400), scale: 20 },
      ...(style && { styleId: style.id }),
    });
  },
};

/** Jídelní stůl a kuchyňská linka, vrátí rozměr stolu. */
export function tableAndKitchen(c: SampleContext, north: Id) {
  const size = { width: 1800, depth: 900 };
  // Bod umístění je střed zadní hrany: deska stolu je přesně pod ostrůvkem.
  c.run('item.place', { storeyId: c.storeyId, template: 'table', point: vec(1900, 2750), params: size });
  c.run('assembly.createRow', { kind: 'kitchen', wallId: north, point: vec(1800, H), width: 3600 });
  return size;
}

/** Obývací pokoj z makety se čtyřmi výškami, stolem a kuchyňskou linkou. */
export function levels(c: SampleContext) {
  const { living, north } = flat(c);
  const size = tableAndKitchen(c, north);
  const [ceilingId = ''] = c.run('ceiling.create', { roomId: living, clearHeight: 2650 });
  const add = (p: Record<string, unknown>) => c.run('ceiling.addLevel', { ceilingId, ...p })[0] ?? '';
  const band = add({ kind: 'band', width: 500, clearHeight: 2500 });
  const under = [vec(0, H - 1500), vec(3600, H - 1500), vec(3600, H), vec(0, H)];
  add({ kind: 'drop', name: 'Nad linkou', points: under, clearHeight: 2400 });
  const table = { center: vec(1900, 2300), ...size };
  const island = add({ kind: 'island', name: 'Nad stolem', ...table, clearHeight: 2400 });
  return { ceilingId, band, island };
}

/** Příčný řez obývacím pokojem 1 : 20 ve stylu Projekt. */
export function sectionAt(c: SampleContext, x: number, from = -800, to = H + 800): void {
  const style = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
  c.run('section.create', {
    ...{ start: vec(x, from), end: vec(x, to), scale: 20 },
    ...(style && { styleId: style.id }),
  });
}

export const CEILING_LEVELS: Sample = {
  key: 'podhledy-urovne',
  title: 'Podhledy: úrovně a rovná čela',
  description:
    'Obývací pokoj z makety: základní výška +2,650, pás po obvodu +2,500, sníženina nad linkou a ostrůvek nad stolem ' +
    '+2,400. Vyber podhled za čárkovanou hranu, klikni do ostrůvku a táhni ho; čela se přesunou s ním. ' +
    'Další úroveň přidá sekce Přidat úroveň. Řez A vede stolem i linkou.',
  kind: 'scena',
  date: '2026-12-27',
  build(c) {
    levels(c);
    sectionAt(c, 1350);
  },
};
