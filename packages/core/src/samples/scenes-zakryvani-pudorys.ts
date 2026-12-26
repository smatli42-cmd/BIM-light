// Testovací scéna „zakrývání nábytku v půdorysu“ (docs/STAV-zakryvani-pudorys.md): jídelní stůl se zasunutými
// židlemi (i s vlastní značkou a jako značka 2D), kulatý stůl, psací stůl s kontejnerem, linka s horními skříňkami, pult s nástavcem a skleněný stolek.
// Vymyšlené rozměry, jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const at = (c: SampleContext, x: number, y: number) => ({ storeyId: c.storeyId, point: vec(x, y) });

/** Jídelní stůl: pět zasunutých židlí a jedna odsunutá. */
function dining(c: SampleContext): void {
  const params = { width: 1800, depth: 900, height: 750, chairs: 0 };
  c.run('item.place', { template: 'table', ...at(c, 2000, 2700), params });
  for (const [i, x] of [1400, 2000, 2600].entries()) {
    c.run('item.place', { template: 'chair', ...at(c, x, 2880), rotation: 0 });
    c.run('item.place', { template: 'chair', ...at(c, x, i === 2 ? 1150 : 1620), rotation: 180 });
  }
}

/** Kulatý stůl se čtyřmi židlemi natočenými ke středu. */
function round(c: SampleContext): void {
  const [cx, cy, r] = [5200, 2250, 780];
  c.run('cabinet.createTable', {
    ...at(c, cx - 550, cy - 550),
    ...{ width: 1100, height: 750, shape: 'round', base: 'pedestal', name: 'Kulatý stůl' },
  });
  for (const angle of [45, 135, 225, 315]) {
    // Předek židle míří ke středu: záda leží na kružnici r.
    const a = (angle * Math.PI) / 180;
    const back = vec(cx - r * Math.sin(a), cy + r * Math.cos(a));
    c.run('item.place', { template: 'chair', ...at(c, back.x, back.y), rotation: angle });
  }
}

/** Psací stůl s kontejnerem zasunutým pod deskou a kancelářskou židlí. */
function desk(c: SampleContext): void {
  const where = at(c, 7200, 3200);
  c.run('cabinet.createTable', {
    ...where,
    width: 1600,
    depth: 750,
    height: 740,
    base: 'frame',
    name: 'Psací stůl',
  });
  c.run('cabinet.create', {
    ...at(c, 8250, 3280),
    ...{ width: 420, height: 600, depth: 560, plinth: 0, shelves: 0, doors: 1, name: 'Kontejner' },
  });
  c.run('item.place', { template: 'chair', ...at(c, 7750, 2900), rotation: 180 });
}

/** Linka u stěny: dřez, varná deska s digestoří, horní skříňky. */
function kitchen(c: SampleContext, wallId: string | undefined): void {
  const made = c.run('assembly.createRow', { kind: 'kitchen', wallId, point: vec(2000, 6500), width: 3000 });
  const [, , sink, , hob, , , , , over] = made;
  const worktop = made.at(-1);
  const onTop = (template: string, cabinet: string | undefined) =>
    c.run('item.place', {
      template,
      mount: { kind: 'face', side: 'top', host: { worktop, cabinet }, u: 300, v: 290 },
    })[0];
  onTop('sink', sink);
  c.run('selection.delete', { cabinetIds: [over] });
  c.run('appliance.placeHood', { hobId: onTop('hob', hob) });
}

/** Pult s nástavcem: nižší deska a na ní u strany hosta vyšší díl. */
function counter(c: SampleContext): void {
  const box = { width: 1800, plinth: 0, shelves: 0, doors: 0 };
  c.run('cabinet.create', { ...at(c, 5400, 5000), ...box, height: 750, depth: 700, name: 'Pult' });
  c.run('cabinet.create', {
    ...at(c, 5300, 5450),
    ...{ ...box, width: 2000, height: 350, depth: 350, elevation: 750, name: 'Nástavec pultu' },
  });
  c.run('item.place', { template: 'chair', ...at(c, 6300, 4700), rotation: 180 });
}

/** Skleněný stolek: polštář pod ním je vidět. */
function glass(c: SampleContext): void {
  const top = Object.values(c.model.materials).find((x) => x.transparent3D)?.id;
  c.run('item.place', {
    ...{ template: 'coffeeTable', ...at(c, 8300, 6000), materials: { top } },
    params: { width: 1100, depth: 700, height: 420 },
  });
  c.run('item.place', {
    ...{ template: 'nightstand', ...at(c, 8300, 5800) },
    params: { width: 400, depth: 350, height: 350 },
  });
}

/** Obrys vlastní značky židle 450 × 520: vyklenutá záda a zaoblený sedák. */
const CHAIR_BACK = [vec(0, 90), vec(20, 30), vec(110, 0), vec(340, 0), vec(430, 30), vec(450, 90)];
const CHAIR_SEAT = [vec(430, 90), vec(420, 470), vec(370, 520), vec(80, 520), vec(30, 470), vec(20, 90)];

/** Stůl, kde židle mají vlastní půdorysnou značku, a dvě značky 2D židle bez tělesa. */
function ownSymbols(c: SampleContext): void {
  const params = { width: 2400, depth: 900, height: 750, chairs: 0 };
  c.run('item.place', { template: 'table', ...at(c, 11000, 4200), params });
  const chair = (x: number, y: number, rotation: number) =>
    c.run('item.place', { template: 'chair', ...at(c, x, y), rotation })[0];
  const chairs = [
    chair(10200, 4380, 0),
    chair(11000, 4380, 0),
    chair(11800, 4850, 0),
    chair(10200, 3120, 180),
  ];
  const typeId = c.model.items[chairs[0] ?? '']?.typeId;
  const [own] = c.run('itemType.duplicate', { typeId, name: 'Židle s vlastní značkou', itemIds: chairs });
  for (const detail of ['coarse', 'medium', 'fine'])
    c.run('itemType.setSymbol', {
      ...{ typeId: own, detail, width: 450, depth: 520 },
      shapes: [
        { kind: 'fill', points: [...CHAIR_BACK, ...CHAIR_SEAT] },
        { kind: 'line', points: CHAIR_BACK, closed: true, role: 'outline' },
        { kind: 'line', points: CHAIR_SEAT, closed: true, role: 'outline' },
      ],
    });
  // Značka 2D: jen čáry; vespod ji stůl zakryje, navrchu (výchozí) se kreslí přes něj.
  const [blockId] = c.run('block.create', { name: 'Židle 2D', purpose: 'symbol', units: 'model' });
  for (const points of [CHAIR_BACK, CHAIR_SEAT])
    c.run('draft.create', {
      ...{ blockId, pen: 3 },
      shape: { kind: 'polyline', path: { points, bulges: points.map(() => 0), closed: true } },
    });
  c.run('symbol.place', { storeyId: c.storeyId, blockId, at: vec(10775, 3120), planOrder: 'bottom' });
  c.run('symbol.place', { storeyId: c.storeyId, blockId, at: vec(11575, 3120) });
}

export const ZAKRYVANI_PUDORYS_SCENE: Sample = {
  key: 'zakryvani-pudorys',
  title: 'Zakrývání nábytku v půdorysu podle výšky',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Vyšší kus v půdorysu zakryje nižší: sedáky pod deskou stolu zmizí, opěradla zůstanou. Jídelní stůl (jedna židle ' +
    'odsunutá), kulatý stůl, psací stůl s kontejnerem, kuchyňská linka s dřezem, varnou deskou, digestoří a horními ' +
    'skříňkami, pult s nástavcem a skleněný stolek, který nezakrývá. Vpravo stůl, kde židle mají vlastní půdorysnou ' +
    'značku, a dole u něj dvě značky 2D: levá vespod (stůl ji zakryje), pravá navrchu. ' +
    'Zkus: posuň židli pod stůl a zpět; vyber židli a ' +
    'v info boxu › Pořadí v půdorysu › Vždy navrchu; přepni styl Studie a Projekt (horní skříňky plně / čárkovaně); ' +
    'Nastavení zobrazení › Nábytek › Nábytek zakrytý jiným kusem. AI: „které kusy jsou v půdorysu zakryté a čím?“.',
  build(c) {
    const walls = c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300') },
      points: [vec(0, 0), vec(0, 6600), vec(12800, 6600), vec(12800, 0)],
      closed: true,
    });
    dining(c);
    round(c);
    desk(c);
    kitchen(c, walls[1]);
    counter(c);
    glass(c);
    ownSymbols(c);
  },
};
