// Testovací scéna „osazeni“ (docs/navrh-jednotny-predmet.md kap. 11): totéž umyvadlo na desku, zapuštěné a pod desku
// vedle sebe na třech skříňkách, dřez pod desku a varná deska do roviny; řezy každým z nich. Data vymyšlená.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import type { Seating } from '../item/seating/types.ts';
import { ROUND_BASIN } from './item-template-round.ts';
import type { Sample, SampleContext } from './types.ts';

/** Zadní hrana (líc horní stěny) a středy skříněk. */
const BACK = 2600;
const BASINS: readonly (readonly [number, Seating, string])[] = [
  [700, { kind: 'top' }, 'na desku'],
  [1600, { kind: 'recessed', above: 20 }, 'zapuštěné'],
  [2500, { kind: 'under' }, 'pod desku'],
];
const SINK_X = 3700;
const HOB_X = 4300;

/** Skříňka zády k horní stěně; nahoře lišty, ať má mísa pod deskou místo. */
function cabinet(c: SampleContext, x: number, box: Record<string, unknown>, name: string): string {
  const wall = wallNear(c.model, c.storeyId, vec(x, BACK), 1000);
  if (!wall) throw new Error('Scéna osazení: chybí stěna u skříňky');
  const [id] = c.run('cabinet.create', {
    ...{ wallId: wall.id, point: vec(x, BACK), plinth: 100, top: 'rails', name },
    ...box,
  });
  return id as string;
}

/** Předmět na střed skříňky, zadní hranou `gap` mm před stěnou. */
const put = (c: SampleContext, template: string, x: number, gap: number, seating: Seating) =>
  c.run('item.place', { template, storeyId: c.storeyId, point: vec(x, BACK - gap), seating })[0] as string;

/** Táž kulatá mísa jako tři vlastní šablony s jiným výchozím osazením – dlaždice v Knihovně vedle sebe. */
const TILES: readonly (readonly [string, Seating['kind']])[] = [
  ['Mísa na desku', 'top'],
  ['Mísa pod desku', 'under'],
  ['Mísa zapuštěná', 'recessed'],
];
const templates = (c: SampleContext) =>
  TILES.forEach(([name, first], i) => {
    const kinds = [first, ...TILES.map(([, k]) => k).filter((k) => k !== first)];
    const definition = { ...ROUND_BASIN, name, markPrefix: `UM${i + 1}`, seating: { kinds, above: '20' } };
    c.run('itemTemplate.create', { definition });
  });

export const SEATING_SCENE: Sample = {
  key: 'osazeni',
  title: 'Osazení do desky – umyvadlo na desku, zapuštěné a pod desku, dřez a varná deska',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Totéž umyvadlo třikrát vedle sebe: na desku (v desce jen odpad), zapuštěné (20 mm nad deskou, otvor podle ' +
    'mísy) a pod desku (okraj pod deskou, otvor podle vnitřku mísy); vpravo dřez pod desku a varná deska do roviny. ' +
    'V Obsahu je řez každým předmětem a podélný řez umyvadly. Zkus: klikni na umyvadlo – nahoře v info boxu je Osazení do desky: přepni dlaždici, změň Nad ' +
    'deskou (0 = do roviny); klikni na skříňku vedle umyvadla a na řádek V desce; v nástroji Předmět vyber Umyvadlová mísa a osazení zvol ' +
    'před vložením – obrázek nad volbou ukáže předmět i s kusem desky; v Knihovně › Nábytek › Vlastní šablony je táž ' +
    'mísa třikrát s jiným osazením (⋯ › Upravit šablonu: volba Deska v záhlaví přepne osazení nebo desku vypne); ' +
    'dej skříňce pod umyvadlem zásuvky – info box upozorní, do čeho mísa naráží.',
  build(c) {
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true },
      points: [vec(5000, 2900), vec(-100, 2900), vec(-100, 0), vec(5000, 0)],
    });
    const stands = BASINS.map(([x, , how]) =>
      cabinet(c, x, { width: 900, height: 760, depth: 600, doors: 2 }, `Umyvadlo ${how}`),
    );
    c.run('worktop.create', { cabinetIds: stands });
    const box = { width: 600, height: 860, depth: 600, doors: 1 };
    const kitchen = [cabinet(c, SINK_X, box, 'Dřez'), cabinet(c, HOB_X, box, 'Varná deska')];
    c.run('worktop.create', { cabinetIds: kitchen });
    for (const [x, seating] of BASINS) put(c, 'washbasinTop', x, 100, seating);
    const sink = put(c, 'sink', SINK_X, 70, { kind: 'under' });
    c.run('item.update', { itemId: sink, params: { width: 520, depth: 440 } });
    put(c, 'hob', HOB_X, 40, { kind: 'recessed', above: 0 });
    const cut = { direction: 'left', kind: 'section' };
    c.run('section.create', { ...cut, start: vec(-600, 2350), end: vec(5500, 2350), name: 'Řez podélný' });
    for (const [x, , how] of BASINS)
      c.run('section.create', { ...cut, start: vec(x, -500), end: vec(x, 3400), name: `Umyvadlo ${how}` });
    c.run('section.create', {
      ...cut,
      start: vec(SINK_X, -500),
      end: vec(SINK_X, 3400),
      name: 'Dřez pod desku',
    });
    c.run('section.create', { ...cut, start: vec(HOB_X, -500), end: vec(HOB_X, 3400), name: 'Varná deska' });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    // Řezy vedou středem předmětů: v půdorysu z nich zůstanou jen konce, čára by brala kliknutí na umyvadlo.
    c.run('display.setItems', { viewId: c.viewId, items: { 'section.markLine': { visible: false } } });
    const project = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt');
    if (project)
      for (const s of Object.values(c.model.sections))
        c.run('section.update', { sectionId: s.id, styleId: project.id });
    const [viewId] = Object.keys(c.model.views3d);
    const sectionBox = { min: { x: -150, y: 1200, z: -50 }, max: { x: 4690, y: 2950, z: 1700 } };
    c.run('view3d.setSectionBox', { viewId, sectionBox });
    templates(c);
  },
};
