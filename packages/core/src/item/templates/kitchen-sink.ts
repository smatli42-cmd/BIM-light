// Dřez s odkapem do desky (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5): nerezový dřez 800 × 500 s jednou vanou,
// odkapem vpravo nebo vlevo a stojánkovou baterií u zad. Výřez v desce jako u jednoduchého dřezu (`sink`), značka z makety.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import { CUT_ROLE, VOID_ROLE } from '../../item-template/custom-types.ts';
import type { ItemParams } from '../types.ts';
import {
  circle,
  METAL,
  mixer,
  mmOf,
  portGapOf,
  shapeAt,
  supplyOf,
  waste,
  wasteOf,
  yesNo,
} from './sanitary-parts.ts';
import { choice, text } from './shower-glass.ts';
import { num, seg, type ItemTemplate } from './spec.ts';

/**
 * Lem nad deskou, o kolik je otvor v desce menší než obrys, okraj kolem vany, zadní pruh s baterií a tloušťka
 * dna (mm). Pruh vpředu a vzadu je tak široký, aby vana prošla mezi horní lišty skříňky hluboké 600. */
const [RIM, LIP, SIDE, BACK, FRONT, WALL] = [10, 20, 40, 75, 75, 4];
/** Osa baterie od zad, zaoblení vany a největší podíl šířky, který vana zabere vedle odkapu. */
const [TAP_Y, BOWL_R, SHARE] = [37, 50, 0.5];
/** Rýhy odkapu: počet a šířka (mm). */
const [GROOVES, GROOVE] = [4, 14];

const SIDES = ['Vpravo', 'Vlevo', 'Bez'] as const;

/** Vana a odkap v půdorysu: osa vany, její šířka a začátek odkapu. */
function layout(p: ItemParams) {
  const [w, side] = [num(p, 'width'), text(p, 'drainer')];
  const bowl = side === 'Bez' ? w - 2 * SIDE : w * SHARE;
  const x = side === 'Vlevo' ? w - SIDE - bowl / 2 : SIDE + bowl / 2;
  const free = w - 3 * SIDE - bowl;
  return { bowl, x, tray: side === 'Bez' ? null : { x: side === 'Vlevo' ? SIDE : 2 * SIDE + bowl, w: free } };
}

/** Osa vany a odpadu od levé hrany kusu (mm). */
export const sinkAxis = (p: ItemParams): number => layout(p).x;

export const KITCHEN_SINK: ItemTemplate = builtinItemTemplate(
  {
    ...{
      id: 'kitchenSink',
      name: 'Dřez s odkapem',
      markPrefix: 'DŘ',
      ifcPredefined: 'SINK',
      function: 'fixture',
    },
    params: [
      mmOf('width', 'Šířka', 800, 450, 1200),
      mmOf('depth', 'Hloubka', 500, 400, 600),
      mmOf('bowl', 'Hloubka vany', 180, 120, 260),
      choice('drainer', 'Odkap', SIDES),
      ...[supplyOf(580), portGapOf(100), wasteOf(450)],
      yesNo('tap', 'Baterie'),
    ],
    derived: [
      { key: 'bw', formula: `if(drainer = "Bez", width - ${2 * SIDE}, width * ${SHARE})` },
      { key: 'bh', formula: `depth - ${BACK + FRONT}` },
      { key: 'bx', formula: `if(drainer = "Vlevo", width - ${SIDE} - bw / 2, ${SIDE} + bw / 2)` },
      { key: 'by', formula: `${BACK} + bh / 2` },
      { key: 'top', formula: `bowl + ${RIM}` },
      { key: 'free', formula: `max(width - ${3 * SIDE} - bw, 1)` },
      { key: 'tx', formula: `if(drainer = "Vlevo", ${SIDE}, ${2 * SIDE} + bw)` },
    ],
    roles: [{ key: 'body', label: 'nerez', material: 'stainless' }, METAL],
    parts: [
      {
        ...{ id: 'lem', name: 'Plocha dřezu', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', rimFillet: 3 },
          sections: ['bowl', 'top'].map((at) => ({ at, contour: { roundRect: ['width', 'depth', 20] } })),
        },
        ...{ x: 'width / 2', y: 'depth / 2', z: 0 },
      },
      {
        ...{ id: 'vana', name: 'Vana', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z' },
          sections: [0, 'bowl + 1'].map((at) => ({
            ...{ at, contour: { roundRect: [`bw + ${2 * WALL}`, `bh + ${2 * WALL}`, BOWL_R + WALL] } },
          })),
        },
        ...{ x: 'bx', y: 'by', z: 0 },
      },
      {
        ...{ id: 'vnitrek', name: 'Vnitřek vany', role: VOID_ROLE, from: ['lem', 'vana'] },
        shape: {
          ...{ kind: 'loft', axis: 'z', baseFillet: 15 },
          sections: [WALL, 'top + 5'].map((at) => ({ at, contour: { roundRect: ['bw', 'bh', BOWL_R] } })),
        },
        ...{ x: 'bx', y: 'by', z: 0 },
      },
      {
        ...{ id: 'ryhy', name: 'Rýha odkapu', role: VOID_ROLE, from: ['lem'], shape: { kind: 'box' } },
        ...{ x: `tx + (i + 0.5) * free / n - ${GROOVE / 2}`, y: BACK + 30, z: 'top - 4' },
        ...{ dx: GROOVE, dy: `depth - ${BACK + FRONT + 60}`, dz: 10 },
        ...{ repeat: { count: GROOVES }, when: `drainer <> "Bez" and free > ${GROOVES * GROOVE * 1.5}` },
      },
      waste({ x: 'bx', y: 'by', z: WALL }),
      ...mixer({ x: 'bx', y: TAP_Y, z: 'top' }, 'tap'),
      // Otvor v desce: o lem menší než obrys, zaoblení 10 jako u jednoduchého dřezu.
      {
        ...{ id: 'otvor', name: 'Otvor v desce', role: CUT_ROLE },
        shape: {
          ...{ kind: 'extrusion', axis: 'z', fit: 'exact' },
          contour: { roundRect: [`width - ${2 * LIP}`, `depth - ${2 * LIP}`, 10] },
        },
        ...{ x: 'width / 2', y: 'depth / 2', z: 0, dz: 'bowl' },
      },
    ],
  },
  {
    seating: {
      kinds: ['recessed'],
      ...{ above: () => RIM, maxAbove: () => RIM, rim: (p) => num(p, 'bowl') + RIM },
    },
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'bowl') + RIM }),
    plan: (p) => {
      const [w, d, l] = [num(p, 'width'), num(p, 'depth'), layout(p)];
      const bh = d - BACK - FRONT;
      const outline = shapeAt('roundRect', [w, d, 20], w / 2, d / 2, 'outline');
      const tap = num(p, 'tap') ? [circle(l.x, TAP_Y, 18)] : [];
      // Vana je i v hrubé kresbě: bez ní by kóta osy vedla do prázdna.
      const coarse = [...outline, ...shapeAt('roundRect', [l.bowl, bh, BOWL_R], l.x, BACK + bh / 2)];
      const medium = [...coarse, ...tap];
      const t = l.tray;
      const lines = t
        ? Array.from({ length: GROOVES }, (_, i) => t.x + ((i + 0.5) * t.w) / GROOVES).map((x) =>
            seg(x, BACK + 30, x, d - FRONT - 30),
          )
        : [];
      return { coarse, medium, fine: [...medium, circle(l.x, BACK + bh / 2, 40), ...lines] };
    },
  },
);
