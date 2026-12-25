// Testovací scéna NZ6 – kóty, výškové kóty, razítka, popisky, značka řezu a elektro řízené položkami kresby (návrh
// nastavení zobrazení, akceptační list NZ6): tentýž půdorys ve dvou stylech, jeden pohled s místní úpravou a řez.
// Jen příkazy, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { onCeiling, onWall } from './electro-sample.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

const [W, H, X] = [6000, 4500, 3500];
/** Vrstvy elektra, které styl Projekt skrývá. */
const ELECTRO_LAYERS = ['layer-electro', 'ann-electro'];

const styleId = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

/** Kopie stylu Projekt s viditelným elektrem. */
function electroStyle(c: SampleContext, name: string): string {
  const [id = ''] = c.run('style.create', { name, fromStyleId: styleId(c, 'Projekt') });
  c.run('layerCombination.setStates', {
    combinationId: c.model.display.styles[id]?.layerCombinationId,
    states: Object.fromEntries(ELECTRO_LAYERS.map((l) => [l, { visible: true }])),
  });
  return id;
}

/** Studie: tečky a metry na 2 místa, razítko bez čísla, výšky na 2 místa, přístroje bez označení okruhu. */
function studyLook(c: SampleContext, id: string) {
  c.run('display.setItems', {
    styleId: id,
    items: {
      'dimension.marker': { options: { shape: 'dot' } },
      'dimension.text': { options: { unit: 'm', decimals: 2, trailingZeros: true } },
      'levelDim.text': { options: { decimals: 2 } },
      'levelDim.mark': { options: { filled: true } },
      'room.stamp': { options: { fields: ['name', 'area'] } },
      'section.markArrow': { options: { size: 4 } },
      'electro.mark': { visible: false },
    },
  });
}

/** Dvě místnosti s okny, přístroji a kótami. */
function house(c: SampleContext): readonly string[] {
  const walls = rect(c, 'Zdivo 300', W, H);
  const [north, , south] = walls;
  c.line(vec(X, 0), vec(X, H), { typeId: c.type('Příčka 125'), referenceLine: 'axis' });
  c.run('opening.create', { wallId: north, offset: 1000, width: 1500, height: 1500, sill: 900 });
  c.run('opening.create', { wallId: south, offset: 700, width: 1000, height: 1500, sill: 900 });
  for (const [x, name] of [
    [1700, 'Pokoj'],
    [4800, 'Pracovna'],
  ] as const)
    c.run('room.create', { storeyId: c.storeyId, point: vec(x, 2600), name });
  onWall(c, 'socket', vec(400, 3600), { mark: 'Z1' });
  onWall(c, 'socket', vec(5600, 1400), { mark: 'Z2', height: 1150 });
  onCeiling(c, 'lamp', vec(1700, 1300), { mark: 'S1' });
  return walls;
}

/** Kóty stěn, výškové kóty, značky stěn a text v půdorysu. */
function annotate(c: SampleContext, walls: readonly string[]) {
  const plan = { storeyId: c.storeyId, viewId: c.viewId };
  for (const wallId of walls) c.run('dimension.wholeWall', { wallId, viewId: c.viewId });
  c.run('wallTag.tagAll', { viewId: c.viewId });
  c.run('planLevelDim.create', { ...plan, point: vec(4800, 1000) });
  c.run('planLevelDim.create', {
    ...plan,
    point: vec(-300, -300),
    textAt: vec(-1800, -1500),
    marker: 'circle',
    rt: -300,
    ut: -150,
  });
  const text = { kind: 'text', at: vec(1500, 700), text: 'nová podlaha', height: 2.5 };
  c.run('draft.create', { storeyId: c.storeyId, shape: text, pen: 1 });
}

/** Řez A s délkovou kótou, výškovými kótami a popisem skladby stěny. */
function section(c: SampleContext, id: string, walls: readonly string[]) {
  const [sectionId] = c.run('section.create', {
    name: 'Řez A',
    start: vec(1200, -2500),
    end: vec(1200, H + 2000),
    scale: 50,
    styleId: id,
  });
  const south = walls[2];
  const top = { kind: 'edge', elementId: south, edge: 'top' };
  const floor = { kind: 'storey', storeyId: c.storeyId };
  c.run('sectionDim.create', { sectionId, a: floor, b: top, offset: 1000 });
  c.run('levelDim.create', { sectionId, ref: floor, at: 5000 });
  c.run('levelDim.create', { sectionId, ref: top, at: 5000 });
  c.run('levelDim.create', { sectionId, ref: top, at: 5900, marker: 'arrow' });
  const tag = { at: vec(2350, 1500), points: [vec(3200, 1500)] };
  c.run('compositionTag.create', { sectionId, elementId: south, ...tag });
}

export const DIMENSION_STYLES_SCENE: Sample = {
  key: 'koty-styly',
  title: 'Nastavení zobrazení – kóty, výškové kóty, razítka a elektro ve dvou stylech',
  kind: 'scena',
  date: '2026-12-25',
  description:
    'Tentýž půdorys dvou místností ve dvou stylech. Pracovní okno (Ukázka – projekt) má kóty podle ČSN: šikmá ' +
    'čárka, milimetry, výšky na tři místa, razítko s číslem a u přístrojů označení okruhu. Obsah → Pohledy: ' +
    '„Studie“ má tečky, metry, výšky na dvě místa, plné značky, razítko jen s názvem a plochou a přístroje bez ' +
    'označení; „Projekt bez okruhů“ má stejný styl jako pracovní okno a označení skryté jen místně. Zkus: ' +
    'Zobrazení ⋯ › Nastavení zobrazení… › skupiny Kóty, Výškové kóty, Popisky, Texty, Místnosti, Řezy ' +
    'a pohledy a Elektro; první sloupce mění styl, poslední jen tento pohled. Nastavení kót… a Razítko ' +
    'místnosti v info boxu mění totéž.',
  build(c) {
    const projekt = electroStyle(c, 'Ukázka – projekt');
    const studie = electroStyle(c, 'Ukázka – studie');
    studyLook(c, studie);
    c.run('view.setStyle', { viewId: c.viewId, styleId: projekt });
    c.run('view.setScale', { viewId: c.viewId, scale: 50 });
    const walls = house(c);
    annotate(c, walls);
    section(c, projekt, walls);
    const [study] = c.run('view.save', { viewId: c.viewId, name: 'Studie' });
    c.run('view.setStyle', { viewId: study, styleId: studie });
    const [plain] = c.run('view.save', { viewId: c.viewId, name: 'Projekt bez okruhů' });
    c.run('display.setItems', { viewId: plain, items: { 'electro.mark': { visible: false } } });
  },
};
