// Hrubá stavba domu s podkrovím: základová deska, obvodové zdi 465, střední nosná zeď, příčky, strop
// nad 1.NP, příčky podkroví a schodiště do U. Míry jsou v loft-house-plan.ts. Jen příkazy z registru.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { FLAT, FLOOR, H, LOFT, LOFT_X, LOFT_Y, STAIR, STOREY, storey, W, X, Y } from './loft-house-plan.ts';
import { allWalls } from '../wall/queries.ts';
import type { SampleContext } from './types.ts';

const material = (c: SampleContext, name: string) =>
  Object.values(c.model.materials).find((m) => m.name === name)?.id;

/** Vlastní typ stěny: příčka 115 omítnutá z obou stran. */
function partitionType(c: SampleContext) {
  const plaster = { materialId: material(c, 'Omítka'), thickness: 10, function: 'finish' };
  const [partition] = c.run('wallType.create', {
    name: 'Příčka 135 omítnutá',
    layers: [
      plaster,
      { materialId: material(c, 'Zdivo keramické'), thickness: 115, function: 'core' },
      plaster,
    ],
    properties: { function: 'partition', loadBearing: false, isExternal: false },
  });
  return partition ?? '';
}

/** Příčka s levým (západním / jižním) lícem na zadané čáře; tloušťka jde k východu / severu. */
function partition(c: SampleContext, storeyId: Id, typeId: Id, a: Vec2, b: Vec2, extra = {}): Id {
  const path = { kind: 'line', start: a, end: b };
  const side = b.y > a.y ? 'right' : 'left';
  return c.run('wall.create', { storeyId, typeId, path, side, autoConnect: true, ...extra })[0] ?? '';
}

export function loftShell(c: SampleContext) {
  const p135 = partitionType(c);
  const g = c.storeyId;
  c.run('storey.update', { storeyId: g, height: STOREY });
  c.run('wall.rectangle', {
    ...{ storeyId: g, typeId: c.type('Obvodová zateplená 465') },
    ...{ a: vec(0, 0), b: vec(W, H) },
  });
  const line = (type: Id, x0: number, y0: number, x1: number, y1: number) =>
    partition(c, g, type, vec(x0, y0), vec(x1, y1));
  line(c.type('Nosná zeď 330'), 0, Y.bearing[0], W, Y.bearing[0]);
  line(p135, X.kitchen[0], Y.bearing[1], X.kitchen[0], H);
  line(p135, X.living[0], 0, X.living[0], Y.bearing[0]);
  // Technická místnost: příčka od nosné zdi dolů a příčka k východní zdi s rohem.
  line(p135, X.utility[0], Y.study[0], W, Y.study[0]);
  line(p135, X.utility[0], Y.study[0], X.utility[0], Y.bearing[0]);
  line(p135, X.hall[0], Y.bearing[1], X.hall[0], H);
  line(p135, X.hall[1], Y.entry[0], W, Y.entry[0]);
  // Zdi 1.NP končí na stropě a zdi podkroví na něm stojí hned nad deskou: příčky se pak na obvod napojí i ve
  // výšce skladby podlahy (jinak by v ní procházely fasádou).
  c.run('wall.setHeight', {
    wallIds: allWalls(c.model).map((w) => w.id),
    height: { baseOffset: 0, top: { kind: 'storey', storeys: 1, offset: -FLOOR } },
  });
  c.run('slab.create', {
    ...{ storeyId: g, typeId: c.slabType('ŽB základová deska 300'), topOffset: -FLOOR },
    rect: { a: vec(-315, -315), b: vec(W + 315, H + 315) },
  });
  terrace(c);
  loftWalls(c);
  stair(c);
}

/** Dřevěná terasa před obývacím pokojem, 20 mm pod podlahou. */
function terrace(c: SampleContext) {
  const [typeId] = c.run('slabType.duplicate', {
    ...{ typeId: c.slabType('Podlaha dřevěná 120'), name: 'Terasa dřevěná 120', ownComposition: true },
  });
  c.run('slab.create', {
    ...{ storeyId: c.storeyId, typeId, topOffset: -20 },
    rect: { a: vec(2600, -3465), b: vec(5900, -465) },
  });
}

/** Podkroví: nadezdívka a štíty 465, příčky SDK 100 (vršek ke střeše dostanou v loft-house-roof.ts). */
function loftWalls(c: SampleContext) {
  const [up = ''] = c.run('storey.create', { name: LOFT, elevation: STOREY, height: 3000 });
  c.run('wall.rectangle', {
    ...{ storeyId: up, typeId: c.type('Obvodová zateplená 465') },
    ...{ a: vec(0, 0), b: vec(W, H) },
  });
  const sdk = c.type('SDK příčka 100');
  const line = (x0: number, y0: number, x1: number, y1: number) =>
    partition(c, up, sdk, vec(x0, y0), vec(x1, y1));
  line(0, LOFT_Y[0], W, LOFT_Y[0]);
  // Příčky napříč jsou ze dvou kusů: pod rovným podhledem končí na stropě, pod šikminou jdou ke střeše.
  for (const x of [LOFT_X.bedroom[0], LOFT_X.child[0]]) {
    line(x, LOFT_Y[0], x, FLAT[0]);
    line(x, FLAT[0], x, 0);
  }
  for (const x of [LOFT_X.bath[0], LOFT_X.closet[0]]) {
    line(x, LOFT_Y[1], x, FLAT[1]);
    line(x, FLAT[1], x, H);
  }
  c.run('slab.create', {
    ...{ storeyId: up, typeId: c.slabType('ŽB strop 250'), topOffset: -FLOOR },
    rect: { a: vec(-315, -315), b: vec(W + 315, H + 315) },
  });
}

/** Schodiště do U po zónách: nástup u severní zdi, výstup na vyšší straně podkroví; otvor si vyřízne samo. */
function stair(c: SampleContext) {
  const { landing, start, y0, inner, outer } = STAIR;
  const [stairId] = c.run('stair.create', {
    storeyId: c.storeyId,
    footprint: [
      {
        kind: 'flight',
        left: [vec(start, outer), vec(landing, outer)],
        right: [vec(start, H), vec(landing, H)],
      },
      {
        kind: 'landing',
        outline: [vec(X.kitchen[1], y0), vec(landing, y0), vec(landing, H), vec(X.kitchen[1], H)],
      },
      {
        kind: 'flight',
        left: [vec(landing, inner), vec(start, inner)],
        right: [vec(landing, y0), vec(start, y0)],
      },
    ],
    division: { risers: 18 },
  });
  c.run('stair.setAssembly', {
    stairId,
    from: 'zb-deska-obklad',
    parts: [{ part: 'body', foot: { auto: true }, head: { auto: true } }],
  });
}

/**
 * Otvor schodiště jako jeden obdélník: program ho vyřízne podle podchodné výšky jen nad rameny a mezi nimi
 * (nad zrcadlem) by zůstal pruh stropu. Volá se až po podlahách, ať otvor prochází i skladbou podlahy.
 */
export function stairwell(c: SampleContext) {
  const hole = Object.values(c.model.slabOpenings).find((o) => o.generator);
  const [x0, x1] = [X.kitchen[1], STAIR.start + STAIR.cladding];
  const outline = [vec(x0, STAIR.y0), vec(x1, STAIR.y0), vec(x1, H), vec(x0, H)];
  c.run('slabOpening.setOutline', { openingId: hole?.id, outline });
}

/** Zábradlí: u zrcadla na obou ramenech a v podkroví kolem otvoru (podél chodby a nad nástupním ramenem). */
export function loftRailings(c: SampleContext) {
  const stairId = Object.keys(c.model.stairs)[0];
  c.run('railing.createOnStair', { stairId, side: 'left' });
  const { start, y0, inner } = STAIR;
  const free = (points: Vec2[]) =>
    c.run('railing.create', { storeyId: storey(c, LOFT), segments: [{ kind: 'free', points }] });
  free([vec(X.kitchen[1] + 20, y0 - 50), vec(start + 20, y0 - 50)]);
  free([vec(start + 70, inner + 20), vec(start + 70, H - 95)]);
}
