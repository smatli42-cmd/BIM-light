// Scény zařízení v podhledu (návrh podhledů, etapa P7): prázdný pokoj na řadu bodovek a obývací pokoj z makety s bodovkami,
// závěsnými svítidly, výustkou, revizními dvířky a hlásičem. Polohy jsou z makety (docs/navrh-podhledy).
import { vec } from '../geometry/index.ts';
import { ceilingSlab, H, levels, sectionAt } from './scenes-podhledy.ts';
import { southWall } from './scenes-podhledy-hrany.ts';
import type { Sample } from './types.ts';

/** Šířka ložnice (mm); hluboká je jako obývací pokoj, 5 000. */
const BED = 4000;

export const CEILING_SPOTS: Sample = {
  key: 'podhledy-bodovky',
  title: 'Podhledy: řada bodovek na přesné míry',
  description:
    'Prázdná ložnice 4 000 × 5 000 s podhledem +2,600. Vyber podhled, na kartě Přidat zvol v části Do podhledu Řada bodovek ' +
    'a klikni ke stěně: čtyři bodovky se rozdělí samy a jejich míry jsou v panelu u obrázku. Změň rozteč, počet nebo řad na 2.',
  kind: 'scena',
  date: '2026-12-28',
  build(c) {
    const { storeyId } = c;
    c.run('wall.rectangle', { storeyId, typeId: c.type('Zdivo 300'), a: vec(0, 0), b: vec(BED, H) });
    const south = southWall(c);
    c.run('window.place', { wallId: south, template: 'okno-2k', center: vec(BED / 2, 0) });
    ceilingSlab(c, -300, BED + 300);
    const [roomId = ''] = c.run('room.create', { storeyId, point: vec(BED / 2, H / 2) });
    c.run('room.update', { roomId, number: '1.01', name: 'Ložnice' });
    c.run('ceiling.create', { roomId, clearHeight: 2600 });
  },
};

export const CEILING_FIXTURES: Sample = {
  key: 'podhledy-zarizeni',
  title: 'Podhledy: svítidla, výustka, dvířka a hlásič',
  description:
    'Obývací pokoj z makety: řada čtyř bodovek nad linkou, tři v pásu, dvě závěsná svítidla nad stolem, výustka, revizní ' +
    'dvířka a hlásič kouře. V pohledu na strop klikni na kterékoli a změň jeho polohu; výšku si bere z úrovně, ve které leží. ' +
    'Řez A vede bodovkou i závěsným svítidlem, výkres na list je má v legendě i ve výpisu; Obsah › 3D › „Podhled zespodu“ je ukáže z místnosti.',
  kind: 'scena',
  date: '2026-12-28',
  build(c) {
    const { storeyId } = c;
    const { ceilingId, band, island } = levels(c);
    for (const a of [band, island]) c.run('ceiling.setEdge', { ceilingId, a, b: 'base', edge: 'led' });
    c.run('ceiling.setWallEdge', { ceilingId, wallId: southWall(c), edge: 'curtain' });
    const add = (kind: string, x: number, y: number) =>
      c.run('ceiling.addFixture', { storeyId, kind, point: vec(x, y) });
    c.run('ceiling.arrayFixtures', { storeyId, point: vec(1800, 3950), count: 4, side: 450 });
    for (const y of [4000, 2850, 1700]) add('spot', 6950, y);
    for (const x of [1450, 2350]) add('pendant', x, 2300);
    add('vent', 1800, 4250);
    add('access', 300, 4600);
    add('smoke', 5000, 2600);
    sectionAt(c, 1350);
    c.run('view3d.create', {
      name: 'Podhled zespodu',
      camera: {
        ...{ projection: 'perspective', focalLength: 18, aspect: 1.5 },
        ...{ position: { x: 5600, y: 300, z: 1300 }, target: { x: 2300, y: 3100, z: 2150 } },
      },
    });
  },
};
