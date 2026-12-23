// Testovací scéna Editoru typů pro povrchy, úpravy povrchů, materiály a popisky (docs/maketa-editor-typu-ostatni.md
// 2.8–2.10): penzion se 14 místnostmi, úpravy ze seznamu makety s podobnými počty, vlastní lícová cihla na dvou
// fasádách a u zdiva. Vymyšlená data, jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const [COLS, WIDTH, DEPTH] = [7, 4000, 4500];
const X = COLS * WIDTH;
const Y = 2 * DEPTH;

const NAMES = [
  ...['Koupelna 1', 'Koupelna 2', 'Koupelna 3', 'Pokoj 1', 'Pokoj 2', 'Pokoj 3', 'Pokoj 4'],
  ...['Kuchyně', 'Jídelna', 'Hala', 'Pokoj 5', 'Pokoj 6', 'Šatna', 'Sklad'],
];

function house(c: SampleContext) {
  const outer = c.run('wall.chain', {
    ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
    points: [vec(0, 0), vec(X, 0), vec(X, Y), vec(0, Y)],
  });
  const typeId = c.type('Příčka 125');
  const middle = c.line(vec(0, DEPTH), vec(X, DEPTH), { typeId });
  for (let i = 1; i < COLS; i++) c.line(vec(i * WIDTH, 0), vec(i * WIDTH, Y), { typeId });
  const [south, , north] = outer;
  for (let i = 0; i < COLS; i++) {
    const x = (i + 0.5) * WIDTH;
    c.run('window.place', { wallId: south, template: 'okno-1k', center: vec(x, 0) });
    if (i !== 2) c.run('window.place', { wallId: north, template: 'okno-2k', center: vec(x, Y) });
    c.run('window.place', { wallId: middle, template: 'dvere-1k', center: vec(x, DEPTH) });
  }
  c.run('window.place', { wallId: north, template: 'dvere-vchodove', center: vec(2.5 * WIDTH, Y) });
  const rooms = NAMES.map((name, i) => {
    const point = vec(((i % COLS) + 0.5) * WIDTH, (i < COLS ? 0.5 : 1.5) * DEPTH);
    return c.run('room.create', { storeyId: c.storeyId, point, name })[0] as Id;
  });
  return { rooms, south, north };
}

/** Názvy a povrchy ze seznamu makety; stěrku a kazety 600 × 1200 projekt nepotřebuje. */
function types(c: SampleContext) {
  for (const typeId of ['cov-skim-grey', 'cov-ceiling-grid-1200']) c.run('coveringType.delete', { typeId });
  const name = (typeId: string, text: string) => c.run('coveringType.update', { typeId, name: text });
  name('cov-tiling-300x600', 'Obklad 300 × 600 bílý');
  name('cov-floor-tiles-600', 'Dlažba 600 × 600 šedá');
  name('cov-ceiling-sdk', 'Podhled hladký');
  name('cov-ceiling-grid-600', 'Kazety 600 × 600');
  const white = c.model.materials['mat-cov-tile-white']?.appearanceId;
  c.run('coveringType.update', { typeId: 'cov-tiling-300x600', appearanceId: white });
}

function finish(c: SampleContext, rooms: readonly Id[]) {
  rooms.forEach((roomId, i) => {
    const bath = i < 3;
    const paint = i === 3 || i === 4 ? 'cov-paint-beige' : 'cov-paint-white';
    const low = bath
      ? [{ typeId: 'cov-tiling-300x600', top: 1808 }]
      : i > 6 && i < 11
        ? [{ typeId: 'cov-skirting-tiles', top: 80 }]
        : [];
    const zones = [...low, { typeId: paint, top: null }];
    c.run('covering.setZones', { roomId, zones });
    const floor =
      bath || i === 7 ? 'cov-floor-tiles-600' : i < 7 || i === 10 || i === 11 ? 'cov-vinyl-oak' : null;
    c.run('covering.assign', { roomId, place: 'floor', typeId: floor });
    c.run('covering.assign', {
      roomId,
      place: 'ceiling',
      typeId: bath ? 'cov-ceiling-sdk' : 'cov-paint-white',
    });
  });
}

/** Lícová cihla z makety: povrch zdiva a přetřený jižní a severní líc. */
function bricks(c: SampleContext, walls: readonly (Id | undefined)[]) {
  const [look] = c.run('appearance.create', {
    ...{ name: 'Cihla lícová červená', category: 'zdivo', color: '#a8573f', lineColor: '#cfc8bd' },
    ...{ colorRef: 'NCS S 4040-Y70R', hatchId: 'hatch.cihly-250' },
    format: { width: 250, height: 65, joint: 10, bond: 'half' },
  });
  const masonry = Object.values(c.model.materials).find((m) => m.name === 'Zdivo keramické');
  c.run('material.update', { materialId: masonry?.id, appearanceId: look });
  for (const elementId of walls) c.run('surface.paint', { elementId, face: 'ref', appearanceId: look });
}

/** Skříň vedle dveří v každé místnosti s popiskou, ať je na čem popisky zkoušet. */
function wardrobes(c: SampleContext) {
  NAMES.forEach((name, i) => {
    const [x, low] = [(i % COLS) * WIDTH, i < COLS];
    // Čelem do místnosti: počátek otočené skříně je její pravý přední roh.
    const at = low ? vec(x + 320, DEPTH - 740) : vec(x + 1570, DEPTH + 740);
    const size = {
      angle: low ? 0 : 180,
      width: 1250,
      height: 2200,
      depth: 600,
      plinth: 80,
      shelves: 2,
      doors: 2,
    };
    c.run('cabinet.create', { storeyId: c.storeyId, point: at, name: `Skříň – ${name}`, ...size });
  });
  c.run('label.addAll', { storeyId: c.storeyId, target: 'furniture' });
}

export const EDITOR_TYPU_POVRCHY: Sample = {
  key: 'editor-typu-povrchy',
  title: 'Editor typů – úpravy povrchů, povrchy, materiály a popisky s velkým náhledem',
  kind: 'scena',
  date: '2026-12-23',
  description:
    'Penzion se 14 místnostmi: obklad, dlažba, malby, vinyl a podhled, lícová cihla na fasádě. Zkus: 1) Editor typů ▸ ' +
    'Úpravy povrchů, Obklad: pohledy Plocha, Řez, Pohled a 3D, v sekci Druh a materiál najeď na dlaždice. 2) Upravit ' +
    'povrch, pak klikni na kótu dílce nebo spáry v náhledu a přepiš ji. 3) Povrchy ▸ Cihla lícová červená: Vazba, ' +
    'Natočení, Ukázat kde. 4) „Upravit jen kopii…“ dá kopii úpravy jen místnostem vybraným v modelu, kopii povrchu ' +
    'jen jednomu materiálu. 5) Materiály ▸ Zdivo keramické: V řezu a Ve skladbě. 6) Popisky mají stejný obsah ' +
    've stejném okně.',
  build(c) {
    c.run('view.setScale', { viewId: c.viewId, scale: 50 });
    types(c);
    const { rooms, south, north } = house(c);
    finish(c, rooms);
    bricks(c, [south, north]);
    wardrobes(c);
  },
};
