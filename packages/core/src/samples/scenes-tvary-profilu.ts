// Scéna tvary-profilu (pokyn uživatele 2026-12-26, docs/STAV-nabytek-atyp.md „Skutečné tvary profilů a kování“):
// skříňky s každým druhem úchytky (obloukové madlo ze šablony), dvířka s rámem podle profilu vlysu, stoly
// s nohami z jeklu, trubky a úhelníku, lamely z jeklu, háčky a věšáková lišta, kontejner na kolečkách a skříňka
// na nožkách. Jen příkazy z registru, data vymyšlená.
import { FURNITURE_DISPLAY } from '../cabinet/furniture-display.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import type { Sample, SampleContext } from './types.ts';

const ARCH_STEPS = 14;
/** Oblouk madla: půl elipsy od šroubu ke šroubu, kolmo z čela. */
const archPath = Array.from({ length: ARCH_STEPS + 1 }, (_, i) => {
  const t = (Math.PI * i) / ARCH_STEPS;
  const k = (v: number) => String(Math.round(v * 10000) / 10000);
  return { x: '0', y: `rozteč*${k((1 - Math.cos(t)) / 2)}`, z: `osa*${k(Math.sin(t))}` };
});

/** Obloukové madlo: kulatá tyč z profilu knihovny ohnutá přes rozteč šroubů. */
const archHandle = (profileId: Id): CustomTemplateDef => ({
  name: 'Madlo obloukové',
  markPrefix: 'UCH',
  function: 'hardware',
  mounts: ['front'],
  params: [
    { key: 'rozteč', label: 'Rozteč', unit: 'mm', default: 160, min: 64, max: 640, step: 32 },
    { key: 'odstup', label: 'Odstup od čela', unit: 'mm', default: 32, min: 20, max: 60 },
  ],
  derived: [{ key: 'osa', formula: 'odstup - 5' }],
  checks: [],
  roles: [{ key: 'metal', label: 'Kov' }],
  parts: [
    {
      id: 'o',
      name: 'Oblouk',
      role: 'metal',
      shape: { kind: 'pathProfile', profileId, path: archPath },
      ...{ x: '5', y: '5', z: '0' },
    },
  ],
});

/** Vlys 60 × 18: na líci zkosení a osazení u výplně, na vnitřní hraně drážka 8 × 6. */
const MOULDED = [
  [0, 0],
  [60, 0],
  [60, 6],
  [52, 6],
  [52, 12],
  [60, 12],
  [60, 14],
  [55, 14],
  [48, 18],
  [0, 18],
].map(([x = 0, y = 0]) => vec(x, y));

interface Box {
  readonly x: number;
  readonly mark: string;
  readonly name: string;
  readonly width?: number;
  readonly height?: number;
  readonly elevation?: number;
}

function cabinet(c: SampleContext, b: Box): Id {
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(b.x, 300),
    ...{ width: b.width ?? 600, height: b.height ?? 720, depth: 500, shelves: 0, doors: 0, plinth: 0 },
    elevation: b.elevation ?? 0,
    mark: b.mark,
    name: b.name,
  });
  return id as Id;
}

const bottomOf = (c: SampleContext, id: Id) =>
  c.model.cabinets[id]?.boards.find((b) => b.gen === 'bottom')?.id;

/** K1–K4: tyčové madlo, knoflíky, úchytková lišta, obloukové madlo. */
function handles(c: SampleContext) {
  const [rod] = c.run('profile.create', { form: 'round', dims: { d: 10 }, name: 'Kruh ø 10' });
  const [arch] = c.run('itemTemplate.create', { definition: archHandle(rod as Id) });
  const rows = [
    ['K1', 'Tyčové madlo', 'door', { template: 'handleBar', params: { length: 160 } }],
    ['K2', 'Knoflíky', 'drawers', { template: 'handleKnob' }],
    ['K3', 'Úchytková lišta', 'door', { template: 'handleEdge' }],
    ['K4', 'Obloukové madlo', 'door', { template: arch }],
  ] as const;
  rows.forEach(([mark, name, front, handle], i) => {
    const id = cabinet(c, { x: i * 600, mark, name });
    const drawers = front === 'drawers' ? { drawers: 3 } : {};
    c.run('cabinet.setSpace', { cabinetId: id, path: [], front, ...drawers, handle });
  });
}

/** D1, D2: rámová dvířka s profilem vlysu – na pokos s deskou a tupý spoj se sklem. */
function frames(c: SampleContext) {
  const [profileId] = c.run('profile.create', { name: 'Vlys 60 profilovaný', contour: { points: MOULDED } });
  const styles = [
    ['D1', 'Rám na pokos', 'ramove-dub', 'miter'],
    ['D2', 'Rám tupý se sklem', 'ramove-sklo', 'butt'],
  ] as const;
  styles.forEach(([mark, name, template, joint], i) => {
    const id = cabinet(c, { x: 2600 + i * 600, mark, name });
    const frame = { stile: 60, rail: 60, joint, profileId };
    const [styleId] = c.run('frontStyle.create', { template, name, ...frame });
    c.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'door' });
    c.run('cabinet.setFrontStyle', { cabinetId: id, path: [], styleId });
  });
}

/** P1 na kolečkách, P2 na stavěcích nožkách. */
function feet(c: SampleContext) {
  const items = [
    ['P1', 'Kontejner na kolečkách', 'caster', 75],
    ['P2', 'Skříňka na nožkách', 'foot', 100],
  ] as const;
  items.forEach(([mark, name, kind, h], i) => {
    const id = cabinet(c, { x: 4000 + i * 600, mark, name, width: 450, height: 550, elevation: h });
    c.run('cabinet.setSpace', { cabinetId: id, path: [], front: 'drawers', drawers: 2 });
    c.run('cabinet.addFitting', { cabinetId: id, kind, host: bottomOf(c, id), height: h });
  });
}

/** S1 jekl, S2 trubka, S3 úhelník; lamely z jeklu na čele skříňky L1. */
function tables(c: SampleContext) {
  const table = (x: number, mark: string, name: string, p: object) =>
    c.run('cabinet.createTable', {
      storeyId: c.storeyId,
      point: vec(x, 1700),
      height: 750,
      mark,
      name,
      ...p,
    });
  const [l] = c.run('profile.create', { form: 'l', dims: { b: 50, h: 50, t: 5 }, name: 'Úhelník 50 × 5' });
  table(0, 'S1', 'Stůl – jekl', { width: 1200, depth: 700, base: 'frame', template: 'rhs-40x40' });
  const round = { width: 900, shape: 'round', base: 'pedestal', template: 'tube-80x3' };
  table(1500, 'S2', 'Stůl – trubka', round);
  table(2700, 'S3', 'Stůl – úhelník', { width: 1200, depth: 700, base: 'legs', profileId: l });
  const [rhs] = c.run('profile.create', { form: 'rhs', dims: { b: 30, h: 20, t: 2 }, name: 'Jekl 30 × 20' });
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(4200, 1700),
    ...{ width: 900, height: 750, depth: 400, shelves: 0, doors: 0, plinth: 0 },
    mark: 'L1',
    name: 'Skříňka s lamelami z jeklu',
  });
  // Svislá deska nejvíc vlevo; „přední“ líc svislého dílce napříč je ven.
  const left = c.model.cabinets[id as Id]?.boards.find((b) => b.orientation === 'side' && b.x === 0)?.id;
  const layout = { kind: 'pitch', value: 60 };
  c.run('cabinet.addSlats', {
    cabinetId: id,
    host: { kind: 'board', id: left, face: 'front' },
    profileId: rhs,
    layout,
  });
}

/** V1: stěnový panel s háčky a věšákovou lištou. */
function wardrobePanel(c: SampleContext) {
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(5300, 532),
    ...{ width: 1000, height: 1700, depth: 268 },
    mark: 'V1',
    name: 'Šatní panel',
  });
  c.run('cabinet.fromTemplate', { cabinetId: id, template: 'wall-panel' });
  const rail = { kind: 'hangerRail', host: 'd1', length: 420, x: 60, z: 1000 };
  c.run('cabinet.addFitting', { cabinetId: id, ...rail });
}

export const PROFILE_SHAPES_SCENE: Sample = {
  key: 'tvary-profilu',
  title: 'Skutečné tvary: duté profily, vlysy s profilem, úchytky, háčky, kolečka',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Nábytek kreslený skutečným tvarem. Úchytky: K1 tyčové madlo, K2 knoflíky, K3 úchytková lišta, K4 ' +
    'obloukové madlo ze šablony. Dvířka D1 (pokos) a D2 (tupý spoj, sklo) mají vlysy podle profilu. P1 na ' +
    'kolečkách, P2 na nožkách. Stoly S1 jekl, S2 trubka, S3 úhelník, L1 lamely z jeklu; V1 háčky a věšáková ' +
    'lišta. Řezy ukážou dutiny jeklu a trubky i profil vlysu. Zkus přepnout styl na Studii: ' +
    'v hrubé podrobnosti zůstane jen vnější obrys kování a plné profily.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      // Jen zadní stěna, ať je ve 3D nábytek vidět.
      points: [vec(6700, 3000), vec(-500, 3000)],
    });
    handles(c);
    frames(c);
    feet(c);
    tables(c);
    wardrobePanel(c);
    // Styl Nábytek má jemnou podrobnost: v půdorysu i kování a dutiny profilů.
    const styleId = FURNITURE_DISPLAY.style;
    c.run('view.setStyle', { viewId: c.viewId, styleId });
    const view = (name: string, a: [number, number], b: [number, number], extra: object = {}) =>
      c.run('section.create', {
        start: vec(...a),
        end: vec(...b),
        direction: 'left',
        name,
        styleId,
        ...extra,
      });
    const front = { kind: 'elevation', depth: 1300 };
    view('Čela a úchytky', [-400, -200], [6600, -200], front);
    view('Stoly', [-400, 1500], [6600, 1500], { ...front, depth: 1200 });
    view('Řez rámem D1', [2900, -300], [2900, 1200]);
    view('Řez rámem D2', [3500, -300], [3500, 1200]);
    view('Řez madlem K4', [1840, -300], [1840, 1200]);
    view('Řez kolečkem P1', [4055, -300], [4055, 1200]);
    view('Řez stolem S1', [600, 1500], [600, 2600]);
    view('Řez nohou S2', [1950, 1500], [1950, 2800]);
  },
};
