// Testovací scéna dočasných kót trámu, sloupku a schodiště (STAV-interier, Dočasné kóty trámu, sloupku
// a schodiště): vlevo podkroví se stojatou stolicí (pozednice, vaznice, sloupky, pásky, krokve, kleština, šikmý
// trám), vpravo hala s přímým schodištěm se zábradlím a otvorem ve stropě, schodištěm U, skříní a sloupkem.
// Vymyšlené rozměry.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Koruna nízké zdi podkroví (mm nad podlahou). */
const KNEE = 1000;
/** Spodní líc krokve ve vzdálenosti y od líce zdi: 45° přes pozednici 140 mm. */
const rafterZ = (y: number) => KNEE + 140 + 150 + y;

function rafters(c: SampleContext) {
  const rafter = (x: number, y0: number, eave: number) =>
    c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'rafter',
      start: { x, y: y0, z: rafterZ(eave) },
      end: { x, y: 3500, z: rafterZ(3500) },
      vAlign: 'bottom',
    })[0] as Id;
  const pairs = [500, 1500, 2500, 3500, 4500, 5500, 6500, 7500, 8500, 9500].map((x) => [
    rafter(x, -150, -150),
    rafter(x, 7150, -150),
  ]);
  c.run('beam.collarPair', { rafterIds: pairs[2], z: 3900 });
}

function attic(c: SampleContext) {
  const wallIds = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(10000, 0), vec(10000, 7000), vec(0, 7000)],
    closed: true,
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } },
  });
  for (const id of [wallIds[0], wallIds[2]]) c.run('beam.onWall', { wallIds: [id], align: 'center' });
  for (const y of [2000, 5000]) {
    const [purlin] = c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'purlin',
      start: { x: 0, y, z: rafterZ(2000) },
      end: { x: 10000, y, z: rafterZ(2000) },
      vAlign: 'top',
    });
    for (const x of [1000, 5000, 9000]) {
      const [post] = c.run('beam.post', { storeyId: c.storeyId, point: vec(x, y), topId: purlin });
      if (y === 5000) continue;
      for (const side of [1, -1])
        c.run('beam.brace', { postId: post, purlinId: purlin, side, angle: 45, footHeight: 2100 });
    }
  }
  rafters(c);
  c.run('beam.create', {
    storeyId: c.storeyId,
    start: { x: 6300, y: 2700, z: 2600 },
    end: { x: 7900, y: 4300, z: 2600 },
  });
}

function hall(c: SampleContext) {
  const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: vec(x, y) });
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(12000, 0), vec(20000, 0), vec(20000, 7000), vec(12000, 7000)],
    closed: true,
  });
  const stair = { storeyId: c.storeyId, direction: 90, width: 1000 };
  c.run('stair.createPreset', { ...stair, shape: 'straight', origin: vec(13400, 1200), railings: 'right' });
  c.run('stair.createPreset', { ...stair, shape: 'U-landing', origin: vec(18000, 1500), railings: 'none' });
  c.run('beam.post', { ...at(15600, 5200), height: 2700 });
  c.run('cabinet.create', {
    ...at(14900, 2600),
    ...{ width: 600, height: 870, depth: 600, plinth: 100, name: 'Komoda' },
  });
}

/** Strop haly v 2.NP – otvor nad schodištěm se posune s ním. */
function ceiling(c: SampleContext) {
  const [upper] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  c.run('slab.create', {
    storeyId: upper,
    typeId: Object.keys(c.model.slabTypes)[0],
    rect: { a: vec(12000, 0), b: vec(20000, 7000) },
    topOffset: 0,
  });
}

export const ELEMENT_TEMP_DIMS_SCENE: Sample = {
  key: 'docasne-koty-prvky',
  title: 'Dočasné kóty trámu, sloupku a schodiště – přepis čísla prvek posune',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Vlevo podkroví se stolicí, vpravo hala se dvěma schodišti. Zkus: klikni na krokev – ukáže osové odstupy ' +
    'k sousedním krokvím; klikni na číslo, napiš 900 a Enter, krokev se posune a ostatní stojí. Vaznice měří ' +
    'k druhé vaznici a ke stěně a hláška řekne, že se s ní přizpůsobí pásky a sloupky. Sloupek měří ve dvou ' +
    'směrech, šikmý trám kolmo na svou osu. Schodiště měří obrysem ke stěnám, druhému schodišti, komodě ' +
    'a sloupku; 0 ho přirazí. Kóty jsou vidět i při tažení a při vkládání nástroji Trám a Schodiště.',
  build(c) {
    attic(c);
    hall(c);
    ceiling(c);
  },
};
