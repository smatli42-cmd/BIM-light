// Testovací scéna „koupelna“ (docs/navrh-3d-tvary.md, etapa T5): pět vestavěných zařizovacích předmětů v obložené
// místnosti – umyvadlo na desce, závěsné umyvadlo, závěsné WC, WC kombi a vana. Jen příkazy, data vymyšlená.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import type { CustomTemplateDef } from '../item-template/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Vysoká baterie k umyvadlu na desku (vlastní šablona): tělo ø 34, rameno 150 mm, páka nahoře. */
export const TALL_MIXER: CustomTemplateDef = {
  name: 'Baterie k umyvadlu na desku',
  markPrefix: 'BA',
  function: 'fixture',
  mounts: ['faceTop'],
  params: [{ key: 'height', label: 'Výška', unit: 'mm', default: 290, min: 200, max: 380 }],
  roles: [{ key: 'metal', label: 'kov' }],
  parts: [
    {
      ...{ id: 'telo', name: 'Tělo', role: 'metal' },
      shape: {
        kind: 'revolve',
        axis: 'z',
        segments: 32,
        profile: {
          points: [
            [0, 0],
            [25, 0],
            [25, 5],
            [17, 8],
            [17, 'height - 12'],
            [12, 'height - 6'],
            [0, 'height - 6'],
          ],
        },
      },
      ...{ x: 25, y: 25, z: 0 },
    },
    {
      ...{ id: 'rameno', name: 'Rameno', role: 'metal' },
      shape: {
        ...{ kind: 'tube', d: 22, bend: 18, segments: 20 },
        path: [
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 150, z: 0 },
          { x: 0, y: 150, z: -28 },
        ],
      },
      ...{ x: 25, y: 25, z: 'height - 45' },
    },
    {
      ...{ id: 'paka', name: 'Páka', role: 'metal' },
      shape: { kind: 'cylinder', axis: 'y', sides: 16 },
      ...{ x: 20, y: 20, z: 'height - 10', dx: 10, dy: 80, dz: 10 },
    },
  ],
};

/** Skříňka s deskou u horní stěny vedle vany a na ní umyvadlo na desku s vysokou baterií. */
function washstand(c: SampleContext) {
  const wall = wallNear(c.model, c.storeyId, vec(1650, 3100), 1000);
  if (!wall) throw new Error('Scéna koupelna: chybí stěna u skříňky');
  const [cabinet] = c.run('cabinet.create', {
    ...{ wallId: wall.id, point: vec(1650, 3100) },
    ...{ width: 900, height: 690, depth: 500, plinth: 0, doors: 2 },
  });
  const [worktop] = c.run('worktop.create', { cabinetIds: [cabinet] });
  const on = (y: number) => ({
    storeyId: c.storeyId,
    point: vec(1650, y),
    mount: { kind: 'face', host: { worktop } },
  });
  c.run('item.place', { template: 'washbasinTop', ...on(3005) });
  const [mixer] = c.run('itemTemplate.create', { definition: TALL_MIXER });
  const [id] = c.run('item.place', { template: mixer, ...on(3080) });
  // Stejný chrom jako baterie závěsného umyvadla.
  const metal = Object.values(c.model.materials).find((m) => m.source?.itemId === 'chrome')?.id;
  const typeId = c.model.items[id ?? '']?.typeId;
  if (metal && typeId) c.run('itemType.update', { typeId, materials: { metal } });
}

/** Dlažba, obklad do 2 m a malba nad ním. */
function tiles(c: SampleContext) {
  const [roomId] = c.run('room.create', { storeyId: c.storeyId, point: vec(1900, 1200), name: 'Koupelna' });
  c.run('covering.setZones', {
    roomId,
    zones: [
      { typeId: 'cov-tiling-300x600', top: 1200 },
      { typeId: 'cov-paint-white', top: null },
    ],
  });
  c.run('covering.assign', { roomId, place: 'floor', typeId: 'cov-floor-tiles-600' });
}

/** Řezy přes celou místnost (značky vyjdou vně stěn) a pohled na stěnu s umyvadly. */
function views(c: SampleContext) {
  const cut = { direction: 'left', kind: 'section' };
  const across = (y: number) => ({ ...cut, start: vec(-500, y), end: vec(4500, y) });
  const along = (x: number) => ({ ...cut, start: vec(x, -500), end: vec(x, 3900) });
  c.run('section.create', { ...across(2840), name: 'Řez umyvadly a WC' });
  c.run('section.create', { ...across(900), name: 'Řez WC kombi' });
  c.run('section.create', { ...along(675), name: 'Řez vanou' });
  c.run('section.create', { ...along(3300), name: 'Řez závěsným WC' });
  c.run('section.create', { ...across(1300), kind: 'elevation', name: 'Pohled na umyvadla a WC' });
}

/** 3D pohled do místnosti: ořezový kvádr odřízne pravou a přední stěnu, model zůstává celý. */
function openView(c: SampleContext) {
  const [viewId] = Object.keys(c.model.views3d);
  const sectionBox = { min: { x: -50, y: 310, z: -50 }, max: { x: 3690, y: 3500, z: 2300 } };
  c.run('view3d.setSectionBox', { viewId, sectionBox });
}

export const BATHROOM_SCENE: Sample = {
  key: 'koupelna',
  title: 'Koupelna – umyvadlo na desce, závěsné umyvadlo, závěsné WC, WC kombi a vana',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Koupelna 3,4 × 2,8 m s pěti vestavěnými předměty. Zkus: ve 3D si je prohlédni zblízka (hladké povrchy, ' +
    'mísy, baterie, sifon); klikni na WC a vypni Poklop zavřený – zvedne se; u umyvadla změň šířku, hloubku nebo ' +
    'výšku osy odpadu – sifon se posune s ní; Baterie a Sifon jde vypnout; umyvadlo na desku jde táhnout po ' +
    'desce i s otvorem odpadu. Půdorys má značky ve třech podrobnostech (hrubá obrys, střední mísa, jemná ' +
    'výpust a sedátko). V Obsahu jsou řezy umyvadly, WC a vanou a pohled na stěnu. 3D pohled je oříznutý (Ořez), aby bylo ' +
    'vidět dovnitř.',
  build(c) {
    const [top, , bottom] = c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(4000, 3400), vec(0, 3400), vec(0, 0), vec(4000, 0)],
    });
    if (!top || !bottom) throw new Error('Scéna koupelna: chybí stěny');
    c.run('opening.create', { wallId: bottom, center: vec(2400, 0), width: 800, height: 1970, sill: 0 });
    washstand(c);
    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: vec(x, y) });
    c.run('item.place', { template: 'washbasin', ...at(2550, 3100) });
    c.run('item.place', { template: 'wcWall', ...at(3300, 3100) });
    c.run('item.place', { template: 'bathtub', ...at(300, 2250), rotation: 90 });
    c.run('item.place', { template: 'wc', ...at(300, 900), rotation: 90 });
    tiles(c);
    views(c);
    openView(c);
    // Podrobnost řezu určuje styl: Projekt = střední (materiály v řezu oddělené čarou).
    const project = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt');
    if (project)
      for (const s of Object.values(c.model.sections))
        c.run('section.update', { sectionId: s.id, styleId: project.id });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'medium' });
  },
};
