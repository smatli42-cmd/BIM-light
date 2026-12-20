// Testovací scéna „značky 2D“ (docs/navrh-znacky-2d.md, etapa Z1): výkresová značka Sever, modelové stromy
// (jeden s maskou přes stěnu), postava ve fasádě Jih a druhý půdorys se stylem Projekt,
// který štafáž skryje. Vymyšlené rozměry; jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

type Shape = Record<string, unknown>;

/** Blok účelu Značka s danou kresbou (perem 3 = 0,25 mm). */
function symbolBlock(c: SampleContext, p: Record<string, unknown>, shapes: Shape[]): string {
  const [id] = c.run('block.create', { purpose: 'symbol', ...p });
  for (const shape of shapes) c.run('draft.create', { blockId: id, shape, pen: 3 });
  return id ?? '';
}
const line = (ax: number, ay: number, bx: number, by: number): Shape => ({
  kind: 'line',
  a: vec(ax, ay),
  b: vec(bx, by),
});
const circle = (x: number, y: number, radius: number): Shape => ({
  kind: 'circle',
  center: vec(x, y),
  radius,
});

function blocks(c: SampleContext) {
  const north = symbolBlock(c, { name: 'Sever', units: 'paper', category: 'sc-orientation' }, [
    circle(0, 0, 6),
    line(0, -8, 0, 12),
    line(-4, 4, 0, 12),
    line(4, 4, 0, 12),
  ]);
  const tree = symbolBlock(
    c,
    { name: 'Strom – shora', units: 'model', category: 'sc-vegetation', direction: 'top' },
    [circle(0, 0, 2000), circle(0, 0, 150)],
  );
  const man = symbolBlock(
    c,
    { name: 'Muž – pohled', units: 'model', category: 'sc-staffage', direction: 'elevation' },
    [
      circle(0, 1650, 120),
      line(0, 1530, 0, 900),
      line(0, 900, -150, 0),
      line(0, 900, 150, 0),
      line(-250, 1250, 250, 1250),
    ],
  );
  // Výrazně nesouměrné: auto z boku (příď vpravo, kabina vzadu) – zrcadlení je na něm poznat.
  const car = symbolBlock(
    c,
    { name: 'Auto – z boku', units: 'model', category: 'sc-vehicles', direction: 'top' },
    [
      line(-2200, 0, 2200, 0),
      line(2200, 0, 2200, 500),
      line(2200, 500, 1000, 650),
      line(1000, 650, 300, 1300),
      line(300, 1300, -1100, 1300),
      line(-1100, 1300, -2200, 650),
      line(-2200, 650, -2200, 0),
      circle(-1300, 0, 300),
      circle(1300, 0, 300),
    ],
  );
  menuExtras(c);
  return { north, tree, man, car };
}

/** Z2: další značky do okna Knihovna › Značky 2D (výškové, výkres, vegetace, zařizovací), nevložené. */
function menuExtras(c: SampleContext) {
  symbolBlock(c, { name: 'Výšková kóta', units: 'paper', category: 'sc-levels' }, [
    line(-4, 0, 4, 0),
    line(-4, 0, 0, -4),
    line(4, 0, 0, -4),
    line(0, 0, 14, 0),
  ]);
  symbolBlock(c, { name: 'Značka řezu', units: 'paper', category: 'sc-drawing' }, [
    circle(0, 0, 5),
    line(-5, 0, 5, 0),
    line(0, 5, 0, 12),
  ]);
  symbolBlock(c, { name: 'Keř', units: 'model', category: 'sc-vegetation', direction: 'top' }, [
    circle(0, 0, 600),
    circle(250, 150, 300),
    circle(-200, -200, 250),
  ]);
  symbolBlock(c, { name: 'Umyvadlo 2D', units: 'model', category: 'sc-sanitary-2d', direction: 'top' }, [
    line(-300, 0, 300, 0),
    line(300, 0, 300, 450),
    line(300, 450, -300, 450),
    line(-300, 450, -300, 0),
    circle(0, 250, 150),
  ]);
}

export const ZNACKY_SCENE: Sample = {
  key: 'znacky',
  title: 'Značky 2D – Sever, stromy, postava ve fasádě, styl Projekt',
  kind: 'scena',
  date: '2026-12-20',
  description:
    'Značky 2D Z1: Sever je výkresová značka (20 mm na papíře v každém měřítku), čtyři ' +
    'stromy ø 4 000 jsou modelové (v 1 : 100 40 mm), jeden s maskovací plochou přes roh domu. Nesouměrné auto z boku je vložené třikrát: původně, zrcadlené vodorovně (podle svislé osy) a zrcadlené svisle (podle vodorovné osy). Postava stojí ' +
    've fasádě Jih na ±0,000 a v půdorysu není. Druhý půdorys „1NP – Projekt“ má styl Projekt: štafáž a ' +
    'vegetace (skupina anotací Štafáž) jsou skryté, Sever zůstane. Úprava bloku Strom v Editoru 2D změní ' +
    'všechny stromy; Rozložit udělá z jednoho 2D kresbu. Z2 (?flags=znacky-menu): Shift+Z dvakrát otevře okno ' +
    'Knihovna › Značky 2D s dalšími značkami v kategoriích (výšková kóta, značka řezu, keř, umyvadlo).',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(0, 6000), vec(9000, 6000), vec(9000, 0)],
      closed: true,
    });
    const b = blocks(c);
    c.run('symbol.place', { storeyId: c.storeyId, blockId: b.north, at: vec(11500, 7500) });
    for (const at of [vec(-3500, 8500), vec(3000, 9500), vec(12500, 2000)])
      c.run('symbol.place', { storeyId: c.storeyId, blockId: b.tree, at });
    c.run('symbol.place', { storeyId: c.storeyId, blockId: b.tree, at: vec(9300, -300), mask: true });
    // Auto z boku: první stojí přídí doprava, druhé je zrcadlené vodorovně (příď vlevo), třetí svisle
    // (střechou dolů) – ať je zrcadlení podle každé osy vidět.
    c.run('symbol.place', { storeyId: c.storeyId, blockId: b.car, at: vec(1500, -2500) });
    c.run('symbol.place', { storeyId: c.storeyId, blockId: b.car, at: vec(7500, -2500), mirrorH: true });
    c.run('symbol.place', { storeyId: c.storeyId, blockId: b.car, at: vec(4500, -5500), mirrorV: true });
    const [south] = c.run('section.create', {
      name: 'Jih',
      kind: 'elevation',
      start: vec(-2000, -4000),
      end: vec(11000, -4000),
    });
    c.run('symbol.place', { sectionId: south, blockId: b.man, at: vec(2500, 0) });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('view.create', { storeyId: c.storeyId, styleId, name: '1NP – Projekt' });
  },
};
