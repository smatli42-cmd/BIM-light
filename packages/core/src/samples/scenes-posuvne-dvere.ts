// Posuvné dveře skříně (docs/navrh-posuvne-dvere.md, STAV-nabytek-atyp „Posuvné dveře“): pokoj se všemi pěti druhy
// kování – šatní skříň s deskami mezi boky, dveře před korpusem, zrcadla v rámu a dvě malé skříňky. Ke každému
// svislý řez, aby šly kolejnice porovnat s výkresem výrobce. Jen příkazy z registru, data vymyšlená.
import { vec, type Vec2 } from '../geometry/index.ts';
import { cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

const OUTLINE: Vec2[] = [vec(0, 0), vec(7600, 0), vec(7600, 5000), vec(0, 5000)];

interface Piece {
  readonly mark: string;
  readonly name: string;
  readonly at: Vec2;
  readonly size: Record<string, number>;
  readonly sliding: Record<string, unknown>;
  /** Dělení vnitřku: počet polí a polic v každém. */
  readonly inside: readonly [number, number];
}

const PIECES: readonly Piece[] = [
  {
    ...{ mark: 'A30', name: 'Šatní skříň, dveře mezi boky', at: vec(1700, 4700) },
    size: { width: 2000, height: 2200, depth: 600, plinth: 60 },
    sliding: {},
    inside: [3, 4],
  },
  {
    ...{ mark: 'A31', name: 'Šatní skříň, dveře před korpusem', at: vec(5000, 4700) },
    size: { width: 2400, height: 2200, depth: 650, plinth: 80 },
    sliding: { system: 'front' },
    inside: [3, 4],
  },
  {
    ...{ mark: 'A32', name: 'Šatní skříň se zrcadly v rámu', at: vec(1900, 300) },
    size: { width: 2400, height: 2200, depth: 600, plinth: 60 },
    sliding: { leaves: 3, fill: 'mirror' },
    inside: [3, 4],
  },
  {
    ...{ mark: 'A33', name: 'Horní skříňka', at: vec(4800, 300) },
    size: { width: 1200, height: 700, depth: 350, plinth: 0, elevation: 1400 },
    sliding: {},
    inside: [2, 1],
  },
  {
    ...{ mark: 'A34', name: 'Komoda, dveře vpředu', at: vec(6350, 300) },
    size: { width: 1200, height: 800, depth: 420, plinth: 60 },
    sliding: { system: 'smallFront' },
    inside: [2, 1],
  },
];

/** Styl řezů: jemná podrobnost, ve které jsou i vozíky a vodítka. */
const DETAIL = 'Detail kování';

/** Svislý řez skříní v místě, kde se křídla překrývají, jen do hloubky jedné skříně; `up` = skříň stojí u horní zdi. */
function cut(c: SampleContext, name: string, x: number, up: boolean, depth = 1700) {
  const [a, b] = up ? [vec(x, 3300), vec(x, 4700)] : [vec(x, 1700), vec(x, 300)];
  const style = Object.values(c.model.display.styles).find((x) => x.name === DETAIL);
  const look = { name, depth, scale: 10, ...(style && { styleId: style.id }) };
  c.run('section.create', { start: a, end: b, direction: 'left', ...look });
}

function slidingRoom(c: SampleContext) {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Obvodová zateplená 465'),
    points: OUTLINE,
    closed: true,
  });
  for (const { mark, name, at, size, sliding, inside } of PIECES) {
    const { elevation, ...rest } = size;
    const [id] = cabinetAt(c, at, { ...rest, shelves: 0, doors: 2, mark, name });
    if (!id) continue;
    if (elevation) c.run('cabinet.update', { cabinetId: id, elevation });
    const [cols, shelves] = inside;
    c.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: cols });
    for (let i = 0; i < cols; i++) c.run('cabinet.setSpace', { cabinetId: id, path: [i], shelves });
    c.run('cabinet.setSliding', { cabinetId: id, sliding });
  }
  c.run('section.create', {
    ...{ start: vec(500, 3500), end: vec(6600, 3500), direction: 'left', name: 'Pohled A30 a A31' },
    kind: 'elevation',
  });
  c.run('style.create', { name: DETAIL, preset: 'project' });
  const detail = Object.values(c.model.display.styles).find((x) => x.name === DETAIL);
  if (detail) c.run('style.setOptions', { styleId: detail.id, detail: 'fine' });
  cut(c, 'Řez A30', 1700, true);
  cut(c, 'Řez A31', 5000, true);
  cut(c, 'Řez A32', 1511, false);
  cut(c, 'Řez A33', 4800, false, 700);
  cut(c, 'Řez A34', 6350, false, 700);
}

export const SLIDING_DOORS_SCENE: Sample = {
  key: 'posuvne-dvere',
  title: 'Posuvné dveře skříně – pět druhů kování, míry kolejnic, řezy',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Pokoj s pěti skříněmi. Nahoře A30 (desky mezi boky) a A31 (dveře před korpusem: pojezd je na hraně stropu, ' +
    'vodítko pod dnem, obojí schované za křídly), dole A32 (tři zrcadla v hliníkovém rámu), A33 (malá horní ' +
    'skříňka) a A34 (komoda s dveřmi vpředu). Zkus: řezy Řez A30 až A34 – průřez kolejnic v měřítku 1 : 10; ' +
    'půdorys – osy kolejí a dolní kolejnice čárkovaně; editor skříně › Čela › Posuvné dveře: kování obrázkem, ' +
    'mezera v hloubce, odsazení a šířka kolejnic, řez v panelu se mění s nimi; Ukázat ve 3D otevřenou; výpis ' +
    'kování ukáže průřez a délku kolejnic.',
  build: slidingRoom,
};
