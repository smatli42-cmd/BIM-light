// Testovací scéna „3D tvary předmětů“ (docs/navrh-3d-tvary.md, etapa T2): kulaté a oválné umyvadlo na desku
// z rotace profilu, trubkový sifon, tvary zblízka (osa, část kruhu, prstenec) a přechod mezi obrysy (T3: tělo WC,
// mýdlenka) s prohlubní (T4: závěsné umyvadlo, rohová vana, dvojdřez). Koupelna z vestavěných předmětů má vlastní scénu. Jen příkazy, data vymyšlená.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import type { CustomTemplateDef } from '../item-template/index.ts';
import { CORNER_TUB, DOUBLE_SINK, WALL_BASIN } from './item-template-hollow.ts';
import { SOAP_DISH, WC_BODY } from './item-template-loft.ts';
import { DRILLED_BASIN } from './item-template-void.ts';
import { SHELL_BASIN } from './item-template-shell.ts';
import { OVAL_BASIN, ROUND_BASIN, TUBE_TRAP } from './item-template-round.ts';
import type { Sample, SampleContext } from './types.ts';

/** Tvary zblízka: půlkruhová miska (část kruhu), kolo na vodorovné ose a madlo z trubky s ohyby. */
export const ROUND_SHAPES: CustomTemplateDef = {
  name: 'Zkušební kulaté tvary',
  markPrefix: 'KT',
  function: 'furniture',
  mounts: ['free'],
  params: [{ key: 'úhel', label: 'Úhel misky', unit: '°', default: 180, min: 30, max: 360 }],
  roles: [
    { key: 'body', label: 'Těleso' },
    { key: 'metal', label: 'Kov' },
  ],
  parts: [
    {
      id: 'm',
      name: 'Miska s rovným řezem',
      role: 'body',
      shape: {
        kind: 'revolve',
        axis: 'z',
        angle: 'úhel',
        start: 180,
        profile: {
          points: [
            [0, 0],
            [80, 0],
            [200, 180],
            [180, 180],
            [70, 20],
            [0, 20],
          ],
          bulges: [0, 0.2, 0, -0.2, 0, 0],
        },
      },
      ...{ x: 200, y: 200, z: 0 },
    },
    {
      id: 'k',
      name: 'Kolo',
      role: 'body',
      shape: {
        kind: 'revolve',
        axis: 'y',
        offset: 120,
        profile: {
          points: [
            [0, 0],
            [60, 0],
            [60, 60],
            [0, 60],
          ],
          bulges: [0, 1, 0, 0],
        },
      },
      ...{ x: 700, y: 170, z: 210 },
    },
    {
      id: 't',
      name: 'Madlo z trubky',
      role: 'metal',
      shape: {
        kind: 'tube',
        d: 32,
        wall: 2,
        bend: 60,
        path: [
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 0, z: 400 },
          { x: 300, y: 0, z: 400 },
          { x: 300, y: 0, z: 0 },
        ],
      },
      ...{ x: 1050, y: 200, z: 0 },
    },
  ],
};

/** Keramika a nerez: materiály rolí všech typů scény (šablona role jen pojmenuje). */
function finishes(c: SampleContext) {
  const look = (name: string, category: string, color: string) =>
    c.run('material.create', { name, category, color, hatchId: 'hatch.bez-srafy' })[0];
  const [body, metal] = [look('Keramika bílá', 'Ostatní', '#f4f4f1'), look('Nerez lesklá', 'Kov', '#b9bec4')];
  for (const t of Object.values(c.model.itemTypes)) {
    const all: Record<string, string | undefined> = { body, seat: body, metal };
    const roles = Object.keys(t.materials).filter((k) => all[k]);
    c.run('itemType.update', { typeId: t.id, materials: Object.fromEntries(roles.map((k) => [k, all[k]])) });
  }
}

/** Dvě skříňky s deskou u horní stěny a na ní kulaté a oválné umyvadlo (otvor odpadu vyřízne desku). */
function washstand(c: SampleContext) {
  const p = (x: number) => vec(x, 2400);
  const wall = wallNear(c.model, c.storeyId, p(900), 1000);
  if (!wall) throw new Error('Scéna 3D tvary: chybí stěna u skříněk');
  const box = { width: 700, height: 760, depth: 520, plinth: 100 };
  const cabs = [750, 1450].map((x) => c.run('cabinet.create', { wallId: wall.id, point: p(x), ...box })[0]);
  const [wt] = c.run('worktop.create', { cabinetIds: cabs });
  const on = (x: number, y: number) => ({
    storeyId: c.storeyId,
    point: vec(x, y),
    mount: { kind: 'face', host: { worktop: wt } },
  });
  const [round] = c.run('itemTemplate.create', { definition: ROUND_BASIN });
  const [oval] = c.run('itemTemplate.create', { definition: OVAL_BASIN });
  c.run('item.place', { template: round, ...on(750, 2560) });
  c.run('item.place', { template: oval, ...on(1450, 2550) });
  const [soap] = c.run('itemTemplate.create', { definition: SOAP_DISH });
  c.run('item.place', { template: soap, ...on(1065, 2520) });
}

function views(c: SampleContext) {
  const [kind, direction] = ['section', 'left'];
  c.run('section.create', {
    ...{ start: vec(200, 2350), end: vec(3500, 2350), direction, kind },
    name: 'Řez umyvadly na desce',
  });
  c.run('section.create', {
    ...{ start: vec(200, 1700), end: vec(3500, 1700), direction, kind: 'elevation' },
    name: 'Pohled na umyvadla a sifon',
  });
  c.run('section.create', {
    ...{ start: vec(3000, 1500), end: vec(3000, 3100), direction, kind },
    name: 'Řez tělem WC',
  });
  c.run('section.create', {
    ...{ start: vec(200, 330), end: vec(3500, 330), direction, kind: 'elevation', depth: 900 },
    name: 'Pohled na kulaté tvary',
  });
  c.run('section.create', {
    ...{ start: vec(3700, 2350), end: vec(6600, 2350), direction, kind },
    name: 'Řez vanou a umyvadlem',
  });
  c.run('section.create', {
    ...{ start: vec(4900, 900), end: vec(5900, 900), direction, kind, depth: 400 },
    name: 'Řez dutým umyvadlem',
  });
}

/** Prohlubně (T4): umyvadlo u stěny, vana v rohu vedle a dvojdřez volně vpředu. */
function hollows(c: SampleContext) {
  const put = (definition: CustomTemplateDef, x: number, y: number, rotation = 0) => {
    const [template] = c.run('itemTemplate.create', { definition });
    c.run('item.place', { template, storeyId: c.storeyId, point: vec(x, y), rotation });
  };
  put(WALL_BASIN, 4300, 2600);
  put(CORNER_TUB, 6400, 1900, 270);
  put(DOUBLE_SINK, 3400, 900);
  put(DRILLED_BASIN, 4500, 900);
  put(SHELL_BASIN, 5400, 900);
}

export const SHAPES_3D_SCENE: Sample = {
  key: 'tvary3d',
  title: '3D tvary předmětů – umyvadla z rotace, trubkový sifon, tělo WC z přechodu, vana s prohlubní',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Vlastní šablony s oblými tvary (rotace profilu a trubka po dráze): na desce kulaté a oválné umyvadlo ' +
    's otvorem pro odpad a mýdlenka, vedle na stěně trubkový sifon a tělo WC (přechod mezi čtyřmi obrysy), ' +
    'vpředu tvary zblízka (miska s rovným řezem, kolo, madlo) a dvojdřez, vedle umyvadlo s odečtenými otvory (baterie, přepad, výpust) a umyvadlo duté zespodu, vpravo závěsné umyvadlo a rohová vana ' +
    '(přechod s prohlubní v jednom kuse). Zkus: ve 3D jsou povrchy hladké bez plošek; klikni na kulaté umyvadlo a změň průměr nebo ' +
    'tloušťku stěny; Řez umyvadly na desce ukáže stěnu mísy se zaobleným okrajem a otvor v desce; Pohled na ' +
    'umyvadla a sifon kreslí jen obrys a hrany; u misky změň úhel na 360. Tvary zakládá AI (itemTemplate).',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      // Jen dvě stěny do L, aby byly předměty ve 3D vidět.
      points: [vec(6500, 2900), vec(0, 2900), vec(0, 0)],
    });
    washstand(c);
    const [trap] = c.run('itemTemplate.create', { definition: TUBE_TRAP });
    // Volně u stěny ve výšce 450: osa přívodu 200 mm od líce.
    const [t] = c.run('item.place', { template: trap, storeyId: c.storeyId, point: vec(2400, 2600) });
    c.run('item.update', { itemId: t, elevation: 450 });
    const [wc] = c.run('itemTemplate.create', { definition: WC_BODY });
    c.run('item.place', { template: wc, storeyId: c.storeyId, point: vec(3000, 2600) });
    const [shapes] = c.run('itemTemplate.create', { definition: ROUND_SHAPES });
    c.run('item.place', { template: shapes, storeyId: c.storeyId, point: vec(1700, 900) });
    hollows(c);
    finishes(c);
    views(c);
    // Podrobnost řezu určuje styl: Projekt = střední (materiály v řezu oddělené čarou).
    const project = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt');
    if (project)
      for (const s of Object.values(c.model.sections))
        c.run('section.update', { sectionId: s.id, styleId: project.id });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'medium' });
  },
};
