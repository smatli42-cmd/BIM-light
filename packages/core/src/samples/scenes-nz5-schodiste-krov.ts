// Testovací scéna NZ5 – schodiště, zábradlí a krov řízené položkami kresby (návrh nastavení zobrazení, akceptační
// list NZ5): zděné schodiště do U s obkladem, venkovní na ocelových pásech se sloupkem pod podestou, dva trámy se značkami;
// styl s jinou značkou schodiště, místní úprava uloženého půdorysu a dva stejné řezy. Jen příkazy, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

const [W, H] = [5000, 4500];

const styleId = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

/** Místnost se schodištěm do U: ŽB deska s dřevěným obkladem, zábradlí u zrcadla. */
function indoor(c: SampleContext): string {
  rect(c, 'Zdivo 300', W, H);
  const [stairId = ''] = c.run('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'U-landing',
    origin: vec(1000, 300),
    direction: 90,
    turn: 'right',
    width: 1000,
    railings: 'both',
  });
  c.run('stair.setAssembly', {
    stairId,
    from: 'zb-deska-obklad',
    parts: [{ part: 'tread', sideOffset: -20 }],
  });
  return stairId;
}

/** Venkovní schodiště do L na dvou ocelových pásech pod stupni, sloupek pod podestou s patkou; vrátí polohu sloupku. */
function outdoor(c: SampleContext) {
  const [typeId] = c.run('stairType.create', { from: 'schodnicove' });
  const [railingTypeId] = c.run('railingType.create', { from: 'ocel-lanka' });
  const [stairId = ''] = c.run('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'L-landing',
    origin: vec(W + 1500, 0),
    direction: 90,
    turn: 'right',
    typeId,
    width: 900,
    railings: 'both',
    railingTypeId,
  });
  c.run('stair.setAssembly', { stairId, from: 'stredove-pasy' });
  c.run('stair.addSupport', { stairId, bottomOffset: 0, footing: true });
  return c.model.stairs[stairId]?.supports[0]?.point ?? vec(0, 0);
}

/** Vaznice na sloupku ve 2.NP – prvky krovu se značkou pozice. */
function frame(c: SampleContext, storeyId: string) {
  const beam = (role: string, start: object, end: object) =>
    c.run('beam.create', { storeyId, role, start, end, vAlign: 'top' });
  beam('purlin', { x: 0, y: 4000, z: 2500 }, { x: W, y: 4000, z: 2500 });
  beam('post', { x: 4200, y: 4000, z: 0 }, { x: 4200, y: 4000, z: 2300 });
}

export const DISPLAY_STAIRS_SCENE: Sample = {
  key: 'nz5-schodiste-krov',
  title: 'Nastavení zobrazení – schodiště, zábradlí a krov (značka, zakryté čáry, madlo, řez)',
  kind: 'scena',
  date: '2026-12-23',
  description:
    'Schodiště do U s obkladem, venkovní na ocelových pásech se sloupkem a dva trámy krovu. Obsah → Pohledy: „Jiná značka ' +
    'schodiště“ má vlastní styl (dvojitý zlom, větší kroužek a šipka, všechna čísla, madlo dvěma čarami), „Bez ' +
    'zakrytých čar“ má stejný styl jako 1.NP a zakryté čáry skryté jen místně. Řezy: Řez A celý, „Řez A – jen ' +
    'obrys“ bez hranic dílů a šraf; Řez C přes ocelový sloupek. Zkus: Zobrazení ⋯ › Nastavení zobrazení… › ' +
    'skupina Schodiště a zábradlí: Zlom schodiště, Výstupní čára (průměr kroužku, délka šipky), Zakrytá ' +
    'konstrukce, Madlo; první sloupce mění styl, poslední jen tento pohled. Skupina Krov › Značka pozice: ve ' +
    '2.NP je zapnutá místně. Info box schodiště › Značka schodiště mění totéž.',
  build(c) {
    const projekt = styleId(c, 'Projekt');
    const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    indoor(c);
    const post = outdoor(c);
    frame(c, upper);
    c.run('view.setStyle', { viewId: c.viewId, styleId: projekt });
    for (const v of Object.values(c.model.views)) c.run('view.setScale', { viewId: v.id, scale: 50 });
    views(c, projekt, upper);
    sections(c, projekt, post);
  },
};

function views(c: SampleContext, projekt: string, upper: string) {
  const [mark] = c.run('style.create', { name: 'Ukázka – jiná značka schodiště', fromStyleId: projekt });
  c.run('display.setItems', {
    styleId: mark,
    items: {
      'stair.breakLine': { options: { shape: 'double', gap: 2 } },
      'stair.walkLine': { options: { circle: 4, arrow: 6 } },
      'stair.numbers': { options: { which: 'all' } },
      'railing.lines': { options: { form: 'edges' } },
      'railing.above': { options: { form: 'edges' } },
    },
  });
  const [marked] = c.run('view.save', { viewId: c.viewId, name: 'Jiná značka schodiště' });
  c.run('view.setStyle', { viewId: marked, styleId: mark });
  const [plain] = c.run('view.save', { viewId: c.viewId, name: 'Bez zakrytých čar' });
  const off = { visible: false };
  c.run('display.setItems', { viewId: plain, items: { 'stair.hidden': off, 'stair.supportHidden': off } });
  const above = Object.values(c.model.views).find((v) => v.storeyId === upper)?.id;
  c.run('view.setStyle', { viewId: above, styleId: projekt });
  c.run('display.setItems', { viewId: above, items: { 'beam.tag': { visible: true } } });
}

function sections(c: SampleContext, projekt: string, post: { x: number; y: number }) {
  const [a] = c.run('section.create', {
    start: vec(1500, -1000),
    end: vec(1500, H + 1000),
    scale: 50,
    styleId: projekt,
  });
  const [outline] = c.run('section.duplicate', { sectionId: a, name: 'Řez A – jen obrys' });
  const off = { visible: false };
  c.run('display.setItems', {
    viewId: outline,
    items: { 'stair.layers': off, 'stair.hatch': off, 'stair.sectionLabel': off },
  });
  c.run('section.create', {
    start: vec(post.x, post.y - 4500),
    end: vec(post.x, post.y + 1000),
    scale: 50,
    styleId: projekt,
  });
}
