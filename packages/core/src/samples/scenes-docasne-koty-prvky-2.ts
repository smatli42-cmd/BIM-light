// Testovací scéna dočasných kót dalších prvků (STAV-interier, Dočasné kóty dalších prvků): vlevo plochá střecha
// s atikou, dvěma vpustmi a výlezem, uprostřed místnost se svítidly, zásuvkami, otvorem v podlaze a volným zábradlím,
// vpravo sedlová střecha se dvěma okny a vikýřem. Vše na jednom podlaží, vymyšlené rozměry.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { flatRoofType } from '../flat-roof/recipe.ts';
import { electroView, onCeiling, onWall } from './electro-sample.ts';
import type { Sample, SampleContext } from './types.ts';

const block = (c: SampleContext, a: Vec2, b: Vec2, extra: Record<string, unknown> = {}) =>
  c.run('wall.rectangle', { storeyId: c.storeyId, typeId: c.type('Zdivo 300'), a, b, ...extra });

const height = (c: SampleContext, value: number) => ({
  height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value } },
});

/** Plochá střecha 8 × 6 m za atikou, vpusti v podélné ose, výlez. */
function flatRoof(c: SampleContext) {
  const [a, b] = [vec(0, 0), vec(8000, 6000)];
  block(c, a, b, height(c, 1200));
  const [slabId = ''] = c.run('slab.create', {
    storeyId: c.storeyId,
    typeId: flatRoofType(c),
    rect: { a, b },
    topOffset: 0,
    slabFunction: 'roof',
  });
  c.run('drain.place', { slabId, points: [vec(2000, 3000), vec(6000, 3000)] });
  const rect = { a: vec(1500, 4600), b: vec(2500, 5400) };
  c.run('slabOpening.create', { storeyId: c.storeyId, rect, slabIds: [slabId] });
}

/** Místnost 8 × 6 m: dveře, okno, svítidla v řadě, zásuvky, otvor v podlaze se zábradlím. */
function livingRoom(c: SampleContext) {
  const [a, b] = [vec(11000, 0), vec(19000, 6000)];
  const [south] = block(c, a, b);
  const [slabId = ''] = c.run('slab.create', {
    storeyId: c.storeyId,
    typeId: c.slabType('ŽB strop 250'),
    rect: { a, b },
    topOffset: 0,
  });
  c.run('opening.create', { wallId: south, center: vec(15000, 0), width: 1500, height: 1500, sill: 900 });
  onCeiling(c, 'lamp', vec(13000, 3000));
  onCeiling(c, 'lamp', vec(15500, 3000));
  onWall(c, 'socket', vec(12500, 100));
  onWall(c, 'socket', vec(13500, 100));
  const rect = { a: vec(16500, 3500), b: vec(19000, 4900) };
  c.run('slabOpening.create', { storeyId: c.storeyId, rect, slabIds: [slabId] });
  c.run('railing.create', {
    storeyId: c.storeyId,
    segments: [{ kind: 'free', points: [vec(18900, 3400), vec(16400, 3400), vec(16400, 4900)] }],
  });
}

/** Sedlová střecha 45° nad nadezdívkou: dvě okna a vikýř v jižní rovině. */
function pitchedRoof(c: SampleContext) {
  const [a, b] = [vec(23000, 0), vec(34000, 8000)];
  block(c, a, b, height(c, 800));
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  const common = { storeyId: c.storeyId, rect: { a, b } };
  const [roofId = ''] = c.run('roof.create', {
    ...common,
    typeId,
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  });
  const window = (x: number): Id =>
    c.run('roofWindow.place', {
      roofId,
      point: vec(x, 1500),
      template: 'stresni-kyvne-78x118',
      sill: 1500,
    })[0] ?? '';
  window(25000);
  window(27000);
  c.run('dormer.create', { roofId, point: vec(31000, 1200) });
}

export const MORE_TEMP_DIMS_SCENE: Sample = {
  key: 'docasne-koty-prvky-2',
  title: 'Dočasné kóty vpusti, elektra, střešního okna, vikýře a zábradlí',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Otevři s ?flags=docasne-koty-prvky-2. Zkus: klikni na vpusť v ploché střeše vlevo – ukáže osové odstupy ' +
    'k atice, výlezu a druhé vpusti; klikni na číslo, napiš novou hodnotu a Enter. Svítidlo měří ve dvou ' +
    'směrech, zásuvka jen po stěně k rohu, oknu a druhé zásuvce. Volné zábradlí měří od nejdelšího úseku k hraně ' +
    'otvoru a ke stěně, posune se celá trasa. Střešní okno měří do stran ke štítu a sousedovi, po sklonu k okapu ' +
    'a hřebeni ve skutečné délce. Vikýř (klik na jeho stěnu nebo střechu) měří jen podél okapu. Kóty jsou vidět ' +
    'i při tažení a při vkládání nástroji.',
  build(c) {
    electroView(c);
    flatRoof(c);
    livingRoom(c);
    pitchedRoof(c);
  },
};
