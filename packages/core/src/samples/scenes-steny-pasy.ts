// Testovací scéna výškových pásů a zakončení vrstev (docs/editor-typu-skladby.md): domek se soklem 300 a 800 mm,
// okno přes hranici pásů, příčka T, oblouková a lichoběžníková stěna se soklem a zídky s různým zakončením volného
// konce. Vymyšlená data, jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

type L = readonly [material: string, thickness: number, fn: string];

/** Vrstvy uvnitř → vně (pořadí dat). */
const OUTER: readonly L[] = [
  ['Omítka', 10, 'finish'],
  ['Zdivo keramické', 300, 'core'],
  ['Tepelná izolace EPS', 160, 'insulation'],
  ['Omítka', 10, 'finish'],
];
const LOW: readonly L[] = [
  ['Omítka', 10, 'finish'],
  ['Zdivo keramické', 300, 'core'],
  ['Omítka', 15, 'finish'],
];

const material = (c: SampleContext, name: string): Id =>
  Object.values(c.model.materials).find((m) => m.name === name)?.id ?? '';

function typeOf(c: SampleContext, name: string, layers: readonly L[], external: boolean): Id {
  const params = {
    name,
    layers: layers.map(([m, thickness, fn]) => ({
      materialId: material(c, m),
      thickness,
      function: fn,
    })),
    properties: { isExternal: external, loadBearing: true, function: external ? 'exterior' : 'interior' },
  };
  return c.run('wallType.create', params)[0] ?? '';
}

/** Stejná stěna se soklem dané výšky: XPS 140, líc o 20 mm za hlavním pásem (okapní hrana). */
function withPlinth(c: SampleContext, name: string, height: number): Id {
  const typeId = typeOf(c, name, OUTER, true);
  c.run('wallType.addBand', { typeId, height });
  c.run('wallType.updateLayer', {
    typeId,
    bandIndex: 0,
    layerIndex: 2,
    materialId: material(c, 'Tepelná izolace XPS'),
  });
  c.run('wallType.setBand', { typeId, bandIndex: 0, recess: 20 });
  return typeId;
}

function house(c: SampleContext, low: Id, high: Id) {
  const { storeyId } = c;
  const walls = c.run('wall.rectangle', { storeyId, typeId: low, a: vec(0, 0), b: vec(8000, 6000) });
  const [north = '', east = '', south = ''] = walls;
  c.run('wall.setType', { wallIds: [east, north], typeId: high });
  c.line(vec(4000, 0), vec(4000, 6000), { typeId: c.type('Příčka 150') });
  c.run('window.place', { wallId: south, template: 'dvere-1k', center: vec(2000, 0) });
  c.run('window.place', { wallId: south, template: 'okno-1k', center: vec(6000, 0), sill: 900 });
  // Parapet pod vrškem soklu 800: okno prochází oběma pásy.
  c.run('window.place', { wallId: north, template: 'okno-1k', center: vec(2000, 6000), sill: 500 });
}

const top = (c: SampleContext, value: number) => ({
  height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value } },
});

export const STENY_PASY: Sample = {
  key: 'steny-pasy',
  title: 'Stěny – výškové pásy (sokl) a zakončení vrstev',
  kind: 'scena',
  date: '2026-12-25',
  description:
    'Domek se soklem 300 mm (jih, západ) a 800 mm (sever, východ), vedle oblouková a lichoběžníková stěna se ' +
    'soklem a dole tři zídky s různým zakončením volného konce. Zkus: 1) Editor typů ▸ Stěny ▸ Obvodová se soklem ' +
    '300: sekce Výškové pásy – přepiš výšku soklu nebo ustoupení, přidej pás, rozděl ho. 2) Skladba ▸ Pás stěny: ' +
    'Sokl má vlastní vrstvy. 3) Zakončení vrstev – dlaždice změní ostění a volný konec v půdorysu. 4) Rovinu řezu ' +
    'půdorysu dej na 200 mm: ukáže se skladba soklu. 5) Řez, pohledy, 3D a výkaz stěn.',
  build(c) {
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id ?? '';
    c.run('view.setStyle', { viewId: c.viewId, styleId });
    c.run('material.load', { keys: ['insulation-xps'] });
    const low = withPlinth(c, 'Obvodová se soklem 300', 300);
    const high = withPlinth(c, 'Obvodová se soklem 800', 800);
    house(c, low, high);
    const arc = { kind: 'arc', start: vec(10000, 500), end: vec(14000, 500), bulge: 0.35 };
    c.run('wall.create', { storeyId: c.storeyId, typeId: low, path: arc, autoConnect: true });
    c.line(vec(10000, 5000), vec(14000, 5000), { typeId: low, thicknessStart: 480, thicknessEnd: 680 });
    const fences = [
      ['Zídka – konec obě', 'both'],
      ['Zídka – konec vnější', 'exterior'],
      ['Zídka – konec žádná', 'none'],
    ] as const;
    fences.forEach(([name, ends], i) => {
      const typeId = typeOf(c, name, LOW, false);
      c.run('wallType.setWrap', { typeId, ends });
      const x = 3000 * i;
      c.line(vec(x, -4000), vec(x + 2000, -4000), { typeId, ...top(c, 1200) });
    });
    c.run('section.create', { start: vec(6000, -3000), end: vec(6000, 7500), styleId });
  },
};
