// Testovací scéna označení po druzích (docs/STAV-interier.md, „Označení po druzích“; rozhodnutí uživatele
// 2026-12-22 „Stejné skříně budou mít stejnou popisku“): vymyšlená chodba a pokoj – tři stejné šatní skříně
// A01 (jedna otočená v pokoji), zrcadlená A02, užší A03, dvě stejné kuchyňky A04, popisky a výpis nábytku.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const WARDROBE = { width: 800, height: 2200, depth: 600, plinth: 80, shelves: 3, doors: 1 };
const LOW = { width: 600, height: 870, depth: 560, plinth: 100, doors: 2, shelves: 1 };

const cabinet = (c: SampleContext, point: Vec2, name: string, p: Record<string, unknown>): Id =>
  c.run('cabinet.create', { storeyId: c.storeyId, point, name, ...p })[0] as Id;

/** Chodba 101 a pokoj 102. */
function rooms(c: SampleContext) {
  const [bottom, , top] = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(9000, 0), vec(9000, 4600), vec(0, 4600)],
    closed: true,
  });
  c.run('wall.create', {
    storeyId: c.storeyId,
    typeId: c.type('Příčka 125'),
    path: { kind: 'line', start: vec(5000, 0), end: vec(5000, 4600) },
    connections: [
      { end: 'start', wallId: bottom, at: 'ATPATH' },
      { end: 'end', wallId: top, at: 'ATPATH' },
    ],
  });
  const named: [Vec2, string, string][] = [
    [vec(2500, 2300), '101', 'Chodba'],
    [vec(6300, 2300), '102', 'Pokoj'],
  ];
  for (const [point, number, name] of named) {
    const [roomId] = c.run('room.create', { storeyId: c.storeyId, point });
    c.run('room.update', { roomId, number, name });
  }
}

/** Dvě stejné kuchyňky ze dvou stejných skříněk (druhá je kopie první). */
function kitchenettes(c: SampleContext) {
  const ids = [400, 1000].map((x) => cabinet(c, vec(x, 400), 'Spodní skříňka', LOW));
  c.run('assembly.create', { memberIds: ids, name: 'Kuchyňka' });
  c.run('selection.copy', { cabinetIds: ids, vector: { x: 2200, y: 0 } });
}

export const MARK_TYPES_SCENE: Sample = {
  key: 'oznaceni-druhu',
  title: 'Nábytek – stejné skříně mají stejné označení a popisku',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Tři stejné šatní skříně A01 (dvě v chodbě, jedna otočená v pokoji), zrcadlená A02 (dvířka na druhou ' +
    'stranu), užší A03 a dvě stejné kuchyňky A04. Zkus: Projekt › Výkazy › „Výpis nábytku“ – A01 je jeden řádek, ' +
    '3 ks. Změň šířku jedné A01: dostane A05 a popiska s ní; vrať šířku 800 a je zase A01. Přepiš označení jedné ' +
    'A01 na S10: změní se všechny tři, jedno Zpět je vrátí. Zkopíruj skříň: kopie je také A01.',
  build(c) {
    rooms(c);
    const a = cabinet(c, vec(400, 3800), 'Šatní skříň', WARDROBE);
    c.run('selection.copy', { cabinetIds: [a], vector: { x: 1000, y: 0 } });
    const turned = cabinet(c, vec(8800, 1200), 'Šatní skříň', { ...WARDROBE, angle: 90 });
    c.run('cabinet.update', { cabinetId: turned, name: 'Skříň v pokoji' });
    const mirrored = cabinet(c, vec(2400, 3800), 'Šatní skříň zrcadlená', WARDROBE);
    c.run('selection.transform', { cabinetIds: [mirrored], mirror: { a: vec(2800, 0), b: vec(2800, 1000) } });
    cabinet(c, vec(3400, 3800), 'Úzká skříň', { ...WARDROBE, width: 600 });
    kitchenettes(c);
    c.run('furnitureLabel.addAll', { storeyId: c.storeyId });
    c.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
  },
};
