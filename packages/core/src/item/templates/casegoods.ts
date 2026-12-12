// Šablony Noční stolek, Komoda a TV stolek (návrh volného nábytku 4.3 / 4.4): korpus s čely zásuvek v řadách
// × sloupcích, sokl nebo nožky. Půdorys: hrubá = obrys, střední = + líc čel (čára 20 od čela), jemná = + dělení
// sloupců čárkovaně a úchytky.
import type { ItemBox, ItemParams, ItemShape, SymbolLine } from '../types.ts';
import { box, num, rect, seg, type ItemTemplate, type ParamSpec } from './spec.ts';

const FRONT = 20;
const BASE = 100;
const LEG = 40;
const GAP = 3;

function boxes(p: ItemParams): ItemBox[] {
  const [w, d, h, rows, cols] = [
    num(p, 'width'),
    num(p, 'depth'),
    num(p, 'height'),
    num(p, 'rows'),
    num(p, 'cols'),
  ];
  const legs = p['base'] === 'legs';
  const base: ItemBox[] = legs
    ? [
        [30, 30],
        [w - 30 - LEG, 30],
        [30, d - 30 - LEG],
        [w - 30 - LEG, d - 30 - LEG],
      ].map(([x, y]) => box(x as number, y as number, 0, LEG, LEG, BASE + 50, 'carcass'))
    : [box(0, 0, 0, w, d - FRONT - 50, BASE, 'carcass')];
  const z0 = legs ? BASE + 50 : BASE;
  const fh = (h - z0) / rows;
  const fw = w / cols;
  const fronts = Array.from({ length: rows * cols }, (_, i) => {
    const [r, c] = [Math.floor(i / cols), i % cols];
    return box(c * fw + GAP / 2, d - FRONT, z0 + r * fh + GAP / 2, fw - GAP, FRONT, fh - GAP, 'fronts');
  });
  return [...base, box(0, 0, z0, w, d - FRONT, h - z0, 'carcass'), ...fronts];
}

function plan(p: ItemParams) {
  const [w, d, cols] = [num(p, 'width'), num(p, 'depth'), num(p, 'cols')];
  const outline = rect(0, 0, w, d, 'outline');
  const face = seg(0, d - FRONT, w, d - FRONT);
  const fw = w / cols;
  const splits = Array.from({ length: cols - 1 }, (_, i) => seg(fw * (i + 1), 0, fw * (i + 1), d, 'hidden'));
  const handles: SymbolLine[] = Array.from({ length: cols }, (_, i) =>
    seg(fw * (i + 0.5) - Math.min(80, fw / 4), d + 15, fw * (i + 0.5) + Math.min(80, fw / 4), d + 15),
  );
  return { coarse: [outline], medium: [outline, face], fine: [outline, face, ...splits, ...handles] };
}

interface CaseDefaults {
  readonly width: readonly [number, number, number];
  readonly depth: readonly [number, number, number];
  readonly height: readonly [number, number, number];
  readonly rows: readonly [number, number, number];
  readonly cols: readonly [number, number, number];
  readonly base: 'plinth' | 'legs';
}

/** Parametry: [výchozí, min, max]. */
function caseParams(c: CaseDefaults): ParamSpec[] {
  const mm = (key: string, label: string, [def, min, max]: readonly [number, number, number]): ParamSpec => ({
    key,
    label,
    default: def,
    min,
    max,
    unit: 'mm',
  });
  return [
    mm('width', 'Šířka', c.width),
    mm('depth', 'Hloubka', c.depth),
    mm('height', 'Výška', c.height),
    { key: 'rows', label: 'Řady zásuvek', default: c.rows[0], min: c.rows[1], max: c.rows[2], unit: 'ks' },
    { key: 'cols', label: 'Sloupce', default: c.cols[0], min: c.cols[1], max: c.cols[2], unit: 'ks' },
    { key: 'base', label: 'Podnož', default: c.base, options: ['plinth', 'legs'] },
  ];
}

function makeCase(id: ItemTemplate['id'], name: string, markPrefix: string, c: CaseDefaults): ItemTemplate {
  return {
    id,
    name,
    markPrefix,
    ifcPredefined: 'USERDEFINED',
    params: caseParams(c),
    roles: [
      { key: 'carcass', label: 'korpus', material: 'wood' },
      { key: 'fronts', label: 'čela', material: 'wood' },
    ],
    check: (p) => {
      const free = num(p, 'height') - (p['base'] === 'legs' ? BASE + 50 : BASE);
      if (free / num(p, 'rows') < 100) return `${name}: čelo zásuvky nižší než 100 mm – ubrat řady`;
      return num(p, 'width') / num(p, 'cols') < 250
        ? `${name}: sloupec užší než 250 mm – ubrat sloupce`
        : null;
    },
    build: (p): ItemShape => ({
      width: num(p, 'width'),
      depth: num(p, 'depth'),
      height: num(p, 'height'),
      boxes: boxes(p),
      plan: plan(p),
    }),
  };
}

export const NIGHTSTAND = makeCase('nightstand', 'Noční stolek', 'NS', {
  width: [450, 300, 700],
  depth: [400, 300, 600],
  height: [500, 350, 800],
  rows: [2, 1, 3],
  cols: [1, 1, 1],
  base: 'legs',
});

export const DRESSER = makeCase('dresser', 'Komoda', 'KO', {
  width: [1200, 600, 2400],
  depth: [450, 350, 650],
  height: [800, 500, 1400],
  rows: [4, 3, 5],
  cols: [2, 1, 2],
  base: 'plinth',
});

export const TV_STAND = makeCase('tvStand', 'TV stolek', 'TV', {
  width: [1600, 800, 3000],
  depth: [400, 300, 600],
  height: [500, 300, 700],
  rows: [1, 1, 2],
  cols: [3, 1, 4],
  base: 'plinth',
});
