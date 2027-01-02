// Testovací scéna – kaslík na trám (navrh-rovny-podhled.md): podkroví se sedlovou střechou 22° a rovným stropem ve výšce
// 3 000. Trám A leží v lomu u okapu a jde přes obě místnosti, trám B s dvěma ocelovými profily je pod rovným stropem jen
// v pravé místnosti a končí v líci příčky. Míry jsou vymyšlené.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { CEILING_TYPE_ID } from '../slab-roof/library.ts';
import type { Sample, SampleContext } from './types.ts';

const SLOPE = 22;
/** Světlá výška rovného stropu a místo, kde ho střecha protne sama (od okapu). */
const CLEAR = 3000;
const FOLD = 1500;
/** Výška vztažné roviny střechy, při které šikmina protne strop v místě FOLD. */
const REF = 2409;

export function beam(
  c: SampleContext,
  [width, height]: readonly [number, number],
  bottom: number,
  y: number,
  [x0, x1]: readonly [number, number],
  profile?: { kind: 'rhs'; t: number },
): Id {
  const [typeId = ''] = c.run('beamType.create', {
    ...{ name: `${profile ? 'Jekl' : 'Trám'} ${width} × ${height} y${y}`, width, height },
    // Vzor z knihovny přinese materiál ocel.
    ...(profile && { template: 'rhs-100-5', profile }),
  });
  const [id = ''] = c.run('beam.create', {
    ...{ storeyId: c.storeyId, role: 'beam', typeId, vAlign: 'bottom' },
    ...{ start: { x: x0, y, z: bottom }, end: { x: x1, y, z: bottom } },
  });
  return id;
}

function shell(c: SampleContext): Id[] {
  const wall = (name: string) => Object.values(c.model.wallTypes).find((t) => t.name === name)?.id ?? '';
  const outer = c.run('wall.rectangle', {
    ...{ storeyId: c.storeyId, typeId: wall('Zdivo 300'), a: vec(0, 0), b: vec(10000, 8000) },
  });
  const inner = c.run('wall.create', {
    ...{ storeyId: c.storeyId, typeId: wall('Příčka 150') || wall('Zdivo 300') },
    path: { kind: 'line', start: vec(5000, 0), end: vec(5000, 8000) },
    autoConnect: true,
  });
  // Příkazy vrací i vztahy napojení.
  return [...outer, ...inner].filter((id) => c.model.elements[id]?.category === 'wall');
}

/** Podkroví: zdi, střecha 22°, rovný strop v každé místnosti a místnosti. */
export function attic(c: SampleContext): void {
  const walls = shell(c);
  const roofTypeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  const [roofId = ''] = c.run('roof.create', {
    ...{ storeyId: c.storeyId, typeId: roofTypeId, shape: 'gable', slope: SLOPE },
    ...{ rect: { a: vec(0, 0), b: vec(10000, 8000) }, refOffset: REF },
  });
  // Strop v každé místnosti zvlášť, ke střeše ho prodlouží napojení.
  for (const [x0, x1] of [
    [0, 4850],
    [5000, 10000],
  ] as const) {
    const [slabId = ''] = c.run('slab.create', {
      ...{ storeyId: c.storeyId, typeId: CEILING_TYPE_ID, topOffset: CLEAR + 214 },
      rect: { a: vec(x0, 3000), b: vec(x1, 5000) },
    });
    c.run('slab.joinRoof', { slabId, roofId });
  }
  c.run('wall.attachRoof', { wallIds: walls });
  // Popisky mimo kaslíky a čáry řezů.
  for (const [name, x, stampAt] of [
    ['Pokoj', 2500, vec(2500, 6000)],
    ['Ložnice', 7500, vec(8750, 6000)],
  ] as const) {
    const [roomId] = c.run('room.create', { storeyId: c.storeyId, point: vec(x, 4000), name });
    c.run('room.update', { roomId, stampAt });
  }
}

export const BEAM_BOX_SCENE: Sample = {
  key: 'kaslik',
  title: 'Kaslík na trám: v lomu podhledu a šikminy a pod rovným podhledem',
  kind: 'scena',
  date: '2026-12-31',
  description:
    'Podkroví se střechou 22° a rovným stropem 3 000 nad podlahou. Kaslík A obchází trám v lomu (jedno čelo, dno ' +
    '2 825 přejde rovnou do šikminy), kaslík B dřevěný trám s dvěma ocelovými profily pod rovným stropem (dvě čela). ' +
    'Zkus: 1) Obsah → Řezy → Řez kaslíky: sádrokarton i parozábrana jsou jedna čára. 2) Klik na kaslík → Vlastnosti: ' +
    'mezery, šířka, dno, skladba, čela. 3) Posuň trám – kaslík jde s ním. 4) Přidej &3d: krytina je celá.',
  build(c) {
    attic(c);
    // Dno kaslíku je mezera 10 + sádrokarton 13 + parozábrana 1 pod trámem.
    const a = beam(c, [150, 200], CLEAR - 175 + 24, FOLD - 350, [-150, 10150]);
    const middle = beam(c, [150, 240], CLEAR - 150, 4000, [5000, 10150]);
    const sides = [-102.5, 102.5].map((d) => beam(c, [55, 200], CLEAR - 150, 4000 + d, [5000, 10150]));
    c.run('beamBox.create', { beamIds: [a] });
    c.run('beamBox.create', { beamIds: [middle, ...sides] });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', {
      ...{ start: vec(7500, -1500), end: vec(7500, 9500), styleId, name: 'Řez kaslíky' },
    });
    c.run('section.create', {
      ...{ start: vec(-1500, 4000), end: vec(11500, 4000), styleId, name: 'Řez podél kaslíku' },
    });
    c.run('section.create', {
      ...{ start: vec(-1500, FOLD - 350), end: vec(11500, FOLD - 350), styleId, name: 'Řez podél lomu' },
    });
  },
};

export const BEAM_BOX_SLOPE_SCENE: Sample = {
  key: 'kaslik-sikmina',
  title: 'Kaslík na trám v šikmině: k čelu dojde rovný strop, nebo šikmina',
  kind: 'scena',
  date: '2026-12-31',
  description:
    'Podkroví se střechou 22° a dvěma stejnými trámy v šikmině. U okapu dole dojde ke kaslíku rovný strop, u okapu ' +
    'nahoře šikmina a kaslík z ní vystoupí jen jako schod 74 mm. Zkus: 1) Obsah → Řezy → Řez kaslíky: obě řešení proti ' +
    'sobě. 2) Klik na kaslík → Čela a konce → K čelu dojde: přepni rovný strop a šikminu. 3) Zpět vrátí obojí. ' +
    '4) Přidej &3d: krytina je celá.',
  build(c) {
    attic(c);
    const bottom = CLEAR - 175 + 24;
    const [low, high] = [FOLD - 350, 8000 - FOLD + 350].map((y) =>
      beam(c, [150, 200], bottom, y, [-150, 10150]),
    );
    c.run('beamBox.create', { beamIds: [low] });
    const [id] = c.run('beamBox.create', { beamIds: [high] });
    // Trám jde ve směru +X, od okapu ke hřebeni je to vpravo.
    c.run('beamBox.update', { beamBoxIds: [id], upToRight: 'slope' });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', {
      ...{ start: vec(7500, -1500), end: vec(7500, 9500), styleId, name: 'Řez kaslíky' },
    });
  },
};

export const BEAM_BOX_WIDTH_SCENE: Sample = {
  key: 'kaslik-sirka',
  title: 'Kaslík s různou šířkou: ocel jen na části trámu',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Podkroví se střechou 22° a rovným stropem 3 000. Trám pod rovným stropem má ocel po obou stranách jen v pravé části ' +
    'pokoje, kaslík je u trámu užší a u oceli širší. Trám v lomu u okapu má ocel jen z jedné strany. Zkus: 1) Půdorys: ' +
    'čárkovaný obrys se zubem. 2) Obsah → Řezy: Řez užší částí a Řez širší částí, dno je stejně vysoko. 3) Klik na kaslík → ' +
    'Vlastnosti → Rozměr: obě šířky; zadaná šířka z něj udělá jeden rovný kus, Vrátit podle trámu ho zase rozšíří. ' +
    '4) Posuň konec oceli – zub jde s ním. 5) Přidej &3d.',
  build(c) {
    attic(c);
    // Míry kaslíku u stropu: trám 160 × 240, ocel 80 × 200; v lomu trám 150 × 200.
    const wood = beam(c, [160, 240], CLEAR - 150, 4000, [5000, 10150]);
    const steel = [-120, 120].map((d) => beam(c, [80, 200], CLEAR - 150, 4000 + d, [7500, 10150]));
    c.run('beamBox.create', { beamIds: [wood, ...steel] });
    const low = CLEAR - 175 + 24;
    const edge = beam(c, [150, 200], low, FOLD - 350, [-150, 10150]);
    const one = beam(c, [80, 200], low, FOLD - 350 + 115, [7500, 10150]);
    c.run('beamBox.create', { beamIds: [edge, one] });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    for (const [x, name] of [
      [6500, 'Řez užší částí'],
      [7900, 'Řez širší částí'],
    ] as const)
      c.run('section.create', { start: vec(x, -1500), end: vec(x, 9500), styleId, name });
    c.run('section.create', {
      ...{ start: vec(-1500, 4120), end: vec(11500, 4120), styleId, name: 'Řez podél oceli' },
    });
  },
};

export const BEAM_BOX_PARTS_SCENE: Sample = {
  key: 'kaslik-dve-sirky',
  title: 'Kaslík dvou ručních šířek: 256 u trámu a 437 u oceli',
  kind: 'scena',
  date: '2027-01-02',
  description:
    'Podkroví se střechou 22° a rovným stropem 3 000. Trám pod stropem má ocel po obou stranách jen uprostřed délky. Kaslík má ' +
    'šířku zadanou ručně zvlášť u trámu (oba konce 256) a u oceli (437). Zkus: 1) Klik na kaslík → Vlastnosti → Rozměr: pole ' +
    '„u trámu“ a „u oceli“. 2) Přepiš jedno z nich, druhé zůstane. 3) Vrátit podle trámu u jedné části. 4) Posuň ocel podél ' +
    'trámu – širší část jde s ní. 5) Obsah → Řezy: Řez u trámu a Řez u oceli. 6) Přidej &3d.',
  build(c) {
    attic(c);
    const wood = beam(c, [160, 240], CLEAR - 150, 4000, [5000, 10150]);
    const steel = [-120, 120].map((d) =>
      beam(c, [80, 200], CLEAR - 150, 4000 + d, [6800, 8300], { kind: 'rhs', t: 6 }),
    );
    const [id] = c.run('beamBox.create', { beamIds: [wood, ...steel] });
    c.run('beamBox.update', {
      beamBoxIds: [id],
      partWidths: [
        { beamIds: [wood], width: 256 },
        { beamIds: [wood, ...steel], width: 437 },
      ],
    });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    for (const [x, name] of [
      [6000, 'Řez u trámu'],
      [7500, 'Řez u oceli'],
    ] as const)
      c.run('section.create', { start: vec(x, -1500), end: vec(x, 9500), styleId, name });
  },
};
