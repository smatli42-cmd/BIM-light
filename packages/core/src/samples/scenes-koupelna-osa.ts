// Testovací scéna „koupelna 3 × 2 m“ (docs/navrh-zarizovaci-predmety.md kap. 5, etapy Z1 až Z4): předměty ke stěně s mírou
// na osu. V levé místnosti je horní stěna volná k vyzkoušení a stojí tu starší volný kus; pravá je hotová koupelna se
// sprchou, WC, umyvadlem a vanou s baterií, okótovaná, s výkresem koupelny a s předstěnou. Vymyšlené rozměry.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Hotová koupelna 3 000 × 2 000 vpravo: sprcha v rohu, WC 450 od zástěny, umyvadlo 600 od WC, vana s baterií. */
function showerRoom(c: SampleContext, doorType: string) {
  const { storeyId } = c;
  const [bottom, right, top] = c.run('wall.chain', {
    ...{ storeyId, typeId: c.type('Zdivo 300') },
    points: [vec(3300, -300), vec(6600, -300), vec(6600, 2300), vec(3300, 2300)],
  });
  c.run('window.place', { wallId: bottom, typeId: doorType, center: vec(4700, 0) });
  const point = vec(4800, 1000);
  const place = (template: string, along: object, params?: object) =>
    c.run('item.place', { template, point, along, ...(params && { params }) })[0];
  const shower = place('shower', { wall: top, from: 'left', axis: 450 });
  const wc = place('wcWall', { wall: top, from: shower, axis: 450 });
  place('washbasin', { wall: top, from: wc, axis: 600 });
  place('bathtub', { wall: right, from: 'right', axis: 850 });
  place('tapWall', { wall: right, from: 'right', axis: 850 }, { axis: 750 });
  const [roomId = ''] = c.run('room.create', { storeyId, point, name: 'Koupelna 2' });
  return { roomId, top };
}

export const BATHROOM_AXIS_SCENE: Sample = {
  key: 'koupelna-osa',
  title: 'Koupelna 3 × 2 m – zařizovací předměty s mírou na osu, kóty a výkres koupelny',
  kind: 'scena',
  date: '2026-12-28',
  description:
    'Levá místnost 3 000 × 2 000 s dveřmi 700, radiátorem na pravé stěně a starším volným WC vlevo. Zkus (adresa s ' +
    '?flags=zarizovaci-predmety): ikona Zařizovací předměty › WC, najeď k horní stěně, napiš 450 a Enter; pak ' +
    'Umyvadlo vedle něj, 600 a Enter (měří se od osy WC). Tab měří z druhé strany, Mezerník otočí, Alt vloží volně, ' +
    'Shift nechá předmět v ruce. Klikni na vložený kus: míru na osu přepíšeš v kótě i v panelu, posuň stěnu a jde ' +
    's ní. Klikni na WC vlevo › Uchytit ke stěně. Sprcha › klik u pravého horního rohu: dosedne na obě stěny, baterie je ' +
    'na boční. Předstěna › klik u horní stěny: vyplní mezeru od sprchy k rohu, WC pak vlož k ní. Pravá místnost je hotová: klikni na sprchu a změň zástěnu na S dveřmi, na WC a uvidíš míru od ' +
    'zástěny. Baterie › nad vanu na její osu. Klikni na popisek pravé místnosti: Kóty zapne a vypne osy v půdorysu, Výkres koupelny ' +
    'ukáže stěny s předměty, vývody a výškami. Výšku vývodu změníš u umyvadla v řádku Vývody. Klikni na předstěnu a změň hloubku, předměty jdou s ní.',
  build(c) {
    const { storeyId } = c;
    // Vnitřní líce stěn (Zdivo 300) jsou v 0 a 3 000 × 2 000.
    const [bottom] = c.run('wall.chain', {
      ...{ storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(-300, -300), vec(3300, -300), vec(3300, 2300), vec(-300, 2300)],
    });
    const [typeId = ''] = c.run('windowType.create', { template: 'dvere-1k', name: 'Dveře 70/197' });
    c.run('windowType.update', { typeId, width: 700, height: 1970 });
    c.run('window.place', { wallId: bottom, typeId, center: vec(2100, 0) });
    const right = wallNear(c.model, storeyId, vec(3000, 1000), 500);
    if (!right) throw new Error('Scéna koupelna-osa: chybí pravá stěna');
    c.run('item.place', {
      ...{ template: 'radiator', params: { width: 600 } },
      ...{ point: vec(3000, 500), along: { wall: right.id, from: 'left', axis: 1500 } },
    });
    // Starší kus: 100 mm od levé stěny, volně jako před etapou Z1.
    c.run('item.place', { template: 'wc', storeyId, point: vec(100, 500), rotation: 90 });
    c.run('room.create', { storeyId, point: vec(1500, 1000), name: 'Koupelna' });
    const { roomId, top } = showerRoom(c, typeId);
    // Z3: obklad do 2 100, kóty os v půdorysu a výkres koupelny s předměty a vývody.
    c.run('covering.setZones', {
      roomId,
      zones: [
        { typeId: 'cov-tiling-300x600', top: 2100 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.run('view.setMany', { viewIds: Object.keys(c.model.views), scale: 50 });
    c.run('fixture.dimension', { roomId });
    c.run('roomElevation.create', { roomId, fixtures: 'outlets' });
    // Z4: předstěna k hotovým předmětům, WC a umyvadlo na ni přejdou; vpravo zbude 600. Kóty dostanou i její kraj.
    c.run('wallFront.create', { wallId: top, from: 900, to: 2400 });
    c.run('fixture.dimension', { roomId });
  },
};
