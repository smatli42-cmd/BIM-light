// Šablona Postel (návrh volného nábytku 4.3 / 4.4): rám 50 po obvodu matrace, čelo u zad, matrace, polštáře,
// přikrývka. Půdorys: hrubá = obrys rámu, střední = rám, matrace, polštáře, jemná = + přikrývka s přehybem
// (úhlopříčný roh) a čelo.
import type { ItemBox, SymbolLine, ItemParams, ItemShape } from '../types.ts';
import { box, num, rect, seg, type ItemTemplate } from './spec.ts';

const FRAME = 50;
const HEAD = 60;
const MATTRESS_T = 200;
const PILLOW = 500;

const dims = (p: ItemParams) => {
  const [mw, ml] = [num(p, 'mattressWidth'), num(p, 'mattressLength')];
  return {
    mw,
    ml,
    w: mw + 2 * FRAME,
    d: ml + HEAD + FRAME,
    top: num(p, 'height'),
    head: num(p, 'headboard'),
  };
};

function boxes(p: ItemParams): ItemBox[] {
  const { mw, ml, w, d, top, head } = dims(p);
  const frameTop = top - MATTRESS_T + 50;
  return [
    box(0, 0, 0, w, HEAD, head, 'frame'),
    box(0, HEAD, 150, w, d - HEAD, frameTop - 150, 'frame'),
    ...[
      [0, HEAD],
      [w - 60, HEAD],
      [0, d - 60],
      [w - 60, d - 60],
    ].map(([x, y]) => box(x as number, y as number, 0, 60, 60, 150, 'frame')),
    box(FRAME, HEAD, top - MATTRESS_T, mw, ml, MATTRESS_T, 'mattress'),
  ];
}

function plan(p: ItemParams) {
  const { mw, ml, w, d } = dims(p);
  const n = num(p, 'pillows');
  const outline = rect(0, 0, w, d, 'outline');
  const mattress = rect(FRAME, HEAD, mw, ml);
  const pw = (mw - 50 * (n + 1)) / n;
  const pillows = Array.from({ length: n }, (_, i) => rect(FRAME + 50 + i * (pw + 50), HEAD + 60, pw, 400));
  const medium: SymbolLine[] = [outline, rect(0, 0, w, HEAD), mattress, ...pillows];
  // Přikrývka od polštářů k nohám; přehyb = úhlopříčně odhrnutý roh u nohou vpravo (zrcadlením vlevo).
  const y0 = HEAD + PILLOW + 60;
  const [x1, y1] = [FRAME + mw, HEAD + ml];
  const fold = Math.min(500, mw / 3);
  const duvet: SymbolLine = {
    points: [
      { x: FRAME, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 - fold },
      { x: x1 - fold, y: y1 },
      { x: FRAME, y: y1 },
    ],
    closed: true,
    role: 'inner',
  };
  return {
    coarse: [outline],
    medium,
    fine: [
      ...medium,
      duvet,
      seg(x1, y1 - fold, x1 - fold, y1 - fold),
      seg(x1 - fold, y1 - fold, x1 - fold, y1),
    ],
  };
}

/** Zepředu = od nohou (x = šířka); z boku (x od čela k nohám). */
function elevation(p: ItemParams, side: boolean) {
  const { w, d, top, head } = dims(p);
  const len = side ? d : w;
  const frameTop = top - MATTRESS_T + 50;
  const headboard = side ? rect(0, 0, HEAD, head) : rect(0, frameTop, w, head - frameTop);
  const frame = rect(side ? HEAD : 0, 150, side ? d - HEAD : w, frameTop - 150);
  const mattress = rect(
    side ? HEAD : FRAME,
    top - MATTRESS_T,
    side ? d - HEAD - FRAME : w - 2 * FRAME,
    MATTRESS_T,
  );
  const legs = [rect(side ? HEAD : 0, 0, 60, 150), rect(len - 60, 0, 60, 150)];
  const outline: SymbolLine = side
    ? {
        points: [
          { x: 0, y: 0 },
          { x: d, y: 0 },
          { x: d, y: top },
          { x: HEAD, y: top },
          { x: HEAD, y: head },
          { x: 0, y: head },
        ],
        closed: true,
        role: 'outline',
      }
    : rect(0, 0, w, Math.max(head, top), 'outline');
  return {
    coarse: [outline],
    medium: [headboard, frame, mattress],
    fine: [headboard, frame, mattress, ...legs],
  };
}

export const BED: ItemTemplate = {
  id: 'bed',
  name: 'Postel',
  markPrefix: 'L',
  ifcPredefined: 'BED',
  params: [
    { key: 'mattressWidth', label: 'Šířka matrace', default: 1600, min: 800, max: 2200, unit: 'mm' },
    { key: 'mattressLength', label: 'Délka matrace', default: 2000, min: 1800, max: 2400, unit: 'mm' },
    { key: 'height', label: 'Výška po matraci', default: 500, min: 350, max: 750, unit: 'mm' },
    { key: 'headboard', label: 'Výška čela', default: 900, min: 500, max: 1400, unit: 'mm' },
    { key: 'pillows', label: 'Polštáře', default: 2, min: 1, max: 2, unit: 'ks' },
  ],
  roles: [
    { key: 'frame', label: 'rám', material: 'ltd-oak' },
    { key: 'mattress', label: 'matrace' },
  ],
  check: (p) =>
    num(p, 'headboard') < num(p, 'height') + 100
      ? 'Postel: čelo musí být aspoň o 100 mm vyšší než matrace'
      : null,
  build: (p): ItemShape => {
    const { w, d, top, head } = dims(p);
    return {
      width: w,
      depth: d,
      height: Math.max(top, head),
      boxes: boxes(p),
      plan: plan(p),
      front: elevation(p, false),
      side: elevation(p, true),
    };
  },
};
