// Testovací scéna jednotného předmětu J1–J2 (docs/navrh-jednotny-predmet.md, akceptační list docs/STAV-predmet.md):
// kuchyňská linka u horní stěny s pracovní deskou, horní skříňka nad prostřední skříňkou, stůl v místnosti.
// Mikrovlnka leží na pracovní desce, digestoř visí pod horní skříňkou (spodní líc), tiskárna stojí na stole –
// s uložením na ploše (mount face). Dřez a varná deska (J2) se na desku položí samy a vyříznou v ní výřez
// z dílu výřez modelu. Jen příkazy z registru, data vymyšlená.
import { cabinetBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { wallNear } from '../cabinet/place.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Skříňka zády ke stěně u bodu (bod = střed šířky). */
function cabinet(c: SampleContext, p: Vec2, box: Record<string, number>, name: string): Id {
  const wall = wallNear(c.model, c.storeyId, p, 1000);
  if (!wall) throw new Error('Scéna předmět: chybí stěna u skříňky');
  const [id] = c.run('cabinet.create', { wallId: wall.id, point: p, ...box, name });
  return id as Id;
}

/** Bod u zad skříňky (střed šířky, 20 mm před zády) a její natočení – kus tam stojí zády ke stěně. */
export function atBack(c: SampleContext, id: Id) {
  const cab = c.model.cabinets[id];
  if (!cab) throw new Error('Scéna předmět: chybí skříňka');
  const k = cabinetBox(cab);
  const point = toPlan(cabinetFrame(c.model, cab), k.x + k.dx / 2, k.y + k.dy - 20);
  return { point, rotation: cab.angle };
}

/** Linka, horní skříňka a stůl; dřez, varná deska, mikrovlnka, digestoř a tiskárna uložené na ploše. */
export function predmetKitchen(c: SampleContext) {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(4200, 0), vec(4200, 3200), vec(0, 3200)],
    closed: true,
  });
  const box = { height: 870, depth: 600, plinth: 100 };
  const [b1, b2, b3] = [600, 1200, 1800].map((x) =>
    cabinet(c, vec(x, 2800), { width: 600, ...box }, 'Kuchyňská'),
  );
  const base = [b1, b2, b3] as Id[];
  const [worktop] = c.run('worktop.create', { cabinetIds: base });
  const high = { width: 600, height: 720, depth: 350, plinth: 0, elevation: 1500 };
  const upper = cabinet(c, vec(1200, 2800), high, 'Horní');
  const [microwave] = c.run('item.place', {
    template: 'microwave',
    storeyId: c.storeyId,
    ...atBack(c, b3 as Id),
    mount: { kind: 'face', host: { worktop } },
  });
  // J2: bez mount – dřez a varná deska se samy položí na desku pod sebou a vyříznou v ní výřez.
  const [sink] = c.run('item.place', { template: 'sink', storeyId: c.storeyId, ...atBack(c, b1 as Id) });
  const [hob] = c.run('item.place', { template: 'hob', storeyId: c.storeyId, ...atBack(c, b2 as Id) });
  const [hood] = c.run('item.place', {
    template: 'hood',
    storeyId: c.storeyId,
    ...atBack(c, upper),
    mount: { kind: 'face', side: 'bottom' },
  });
  const [table] = c.run('cabinet.createTable', {
    storeyId: c.storeyId,
    point: vec(2600, 700),
    ...{ width: 1400, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
  });
  const [printer] = c.run('item.place', {
    template: 'printer',
    storeyId: c.storeyId,
    point: vec(2900, 1300),
    mount: { kind: 'face' },
  });
  return { base, upper, worktop, table, microwave, hood, printer, sink, hob };
}

export const PREDMET_SCENE: Sample = {
  key: 'predmet',
  title: 'Jednotný předmět J1–J2 – dřez a varná deska s výřezem, mikrovlnka na desce, digestoř, tiskárna',
  kind: 'scena',
  date: '2026-12-18',
  description:
    'Předměty uložené na ploše hostitele. J2: dřez a varná deska leží na pracovní desce a vyříznou v ní ' +
    'výřez z dílu výřez modelu. Zkus: posuň levou skříňku pod dřezem – dřez i výřez jdou s ní, varná deska ' +
    'stojí; posuň prostřední – jde varná deska; přetáhni dřez mimo linku – zůstane volně bez výřezu; ' +
    'smaž pracovní desku – výřezy zmizí. Klikni na mikrovlnku – info box ' +
    'ukáže Uložení „na ploše: pracovní deska“; posuň skříňky linky – mikrovlnka jde s nimi; posuň nebo otoč ' +
    'stůl – tiskárna jde s ním; změň výšku stolu – tiskárna stoupne; zmenši stůl, až tiskárna spadne mimo – ' +
    'zůstane volně s upozorněním. Uvolnit v info boxu kus odpojí. Nástrojem Předmět (mikrovlnka) klikni nad ' +
    'pracovní desku – náhled hlásí „Na ploše“.',
  build(c) {
    predmetKitchen(c);
    c.run('section.create', {
      start: vec(200, 2000),
      end: vec(4000, 2000),
      direction: 'left',
      name: 'Linka',
    });
  },
};
