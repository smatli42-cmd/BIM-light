// Vymyšlené PDF pro testy (navrh-pdf-podklad část 9): „pult recepce“ 3000 × 1700, výška 750, oblouk R 1000,
// lamely – v měřítku 1:25 na A3, s hladinami jako z CADu. Jen pro testy (pdf-lib je vývojová závislost);
// kreslí se v mm papíru (cm převede na body). Žádná reálná data – vše je smyšlené.
import {
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFOperator,
  PDFString,
  StandardFonts,
  type PDFFont,
  type PDFRef,
} from 'pdf-lib';
import { svgToPng } from '../png.ts';

type Pt = readonly [number, number];
/** Úsek kresby: m / l / c (Bézier) v mm papíru. */
export type PathOp =
  ['m', ...Pt] | ['l', ...Pt] | ['c', number, number, number, number, number, number] | ['h'];

export interface Shape {
  layer: string;
  color: string;
  width?: number;
  dash?: number[];
  fill?: boolean;
  path?: PathOp[];
  /** Text; angle = natočení ve stupních (výchozí 0). */
  text?: { str: string; at: Pt; size: number; angle?: number };
}

const K = 4 / 3;
/** Oblouk jako Bézierovy křivky po nejvýš 90° (pokračuje z aktuálního bodu). */
export function arcOps(c: Pt, r: number, fromDeg: number, toDeg: number): PathOp[] {
  const n = Math.max(1, Math.ceil(Math.abs(toDeg - fromDeg) / 90 - 1e-9));
  const step = ((toDeg - fromDeg) * Math.PI) / 180 / n;
  const k = K * Math.tan(step / 4) * r;
  const out: PathOp[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (fromDeg * Math.PI) / 180 + i * step;
    const a1 = a0 + step;
    const p0: Pt = [c[0] + r * Math.cos(a0), c[1] + r * Math.sin(a0)];
    const p1: Pt = [c[0] + r * Math.cos(a1), c[1] + r * Math.sin(a1)];
    out.push([
      'c',
      p0[0] - k * Math.sin(a0),
      p0[1] + k * Math.cos(a0),
      p1[0] + k * Math.sin(a1),
      p1[1] - k * Math.cos(a1),
      ...p1,
    ]);
  }
  return out;
}

export const poly = (...pts: Pt[]): PathOp[] => pts.map((p, i) => [i ? 'l' : 'm', ...p] as PathOp);
export const rect = (x: number, y: number, w: number, h: number): PathOp[] => [
  ...poly([x, y], [x + w, y], [x + w, y + h], [x, y + h]),
  ['h'],
];

const BLUE = '#0000ff';
/** Hladiny vymyšleného výkresu (každá jiná role). */
export const PULT_LAYERS = [
  'RAZITKO',
  'KOTY',
  'POPIS',
  'SRAFY',
  'NABYTEK',
  'STENY',
  'ELEKTRO',
  'OSY',
  'POHLEDY',
];

export function planShapes(): Shape[] {
  const outline: PathOp[] = [
    ...poly([30, 180], [110, 180]),
    ...arcOps([110, 220], 40, -90, 0),
    ...poly([150, 220], [150, 248]).slice(1),
    ['l', 30, 248],
    ['h'],
  ];
  const dashes: PathOp[] = Array.from({ length: 16 }, (_, i) =>
    poly([34 + i * 4.5, 194], [37 + i * 4.5, 194]),
  ).flat();
  const s = (path: PathOp[], layer = 'NABYTEK', color = BLUE): Shape => ({ layer, color, path });
  return [
    s(outline),
    s(poly([30, 180], [110, 180])), // dvakrát kreslená hrana (duplicita)
    s(dashes),
    s([['m', 68, 225], ...arcOps([60, 225], 8, 0, 360)]), // koš: kružnice ze 4 křivek
    s(rect(40, 238, 4, 3), 'ELEKTRO', '#ff00ff'),
    { ...s(poly([90, 176], [90, 251]), 'OSY', '#ff0000'), dash: [6, 1, 1, 1] },
    s(
      [...poly([30, 176], [150, 176]), ...poly([30, 174], [30, 178]), ...poly([150, 174], [150, 178])],
      'KOTY',
      '#008000',
    ),
    { layer: 'KOTY', color: '#008000', text: { str: '3000', at: [86, 177], size: 2.5 } },
    { layer: 'POPIS', color: '#000000', text: { str: 'PUDORYS 1:25', at: [30, 251], size: 4 } },
  ];
}

function viewShapes(): Shape[] {
  const slats = Array.from({ length: 12 }, (_, i) => rect(202 + i * 10, 182, 6, 26)).flat();
  return [
    { layer: 'POHLEDY', color: '#000000', path: rect(200, 180, 120, 30) },
    { layer: 'POHLEDY', color: '#000000', path: slats },
    { layer: 'POPIS', color: '#000000', text: { str: 'POHLED 1:25', at: [200, 213], size: 4 } },
  ];
}

function sectionShapes(): Shape[] {
  const hatch = Array.from({ length: 6 }, (_, i) => poly([32 + i * 4, 86], [36 + i * 4, 90])).flat();
  return [
    { layer: 'NABYTEK', color: BLUE, path: [...rect(30, 86, 28, 4), ...rect(30, 60, 2, 26)] },
    { layer: 'SRAFY', color: '#808080', path: hatch },
    { layer: 'STENY', color: '#000000', width: 0.5, path: poly([20, 60], [70, 60]) },
    { layer: 'POPIS', color: '#000000', text: { str: 'REZ A-A 1:25', at: [30, 93], size: 4 } },
  ];
}

export function titleShapes(): Shape[] {
  const t = (str: string, y: number): Shape => ({
    layer: 'RAZITKO',
    color: '#000000',
    text: { str, at: [325, y], size: 2.5 },
  });
  return [
    {
      layer: 'RAZITKO',
      color: '#000000',
      path: [...rect(10, 10, 400, 277), ...rect(320, 15, 85, 40), ...poly([320, 30], [405, 30])],
    },
    t('Investor: Ukazka s.r.o.', 48),
    t('Zakazka: Pult recepce', 42),
    t('Meritko 1:25', 36),
    t('Vypracoval: test', 24),
    t('Format A3', 18),
  ];
}

/** Celý vymyšlený list: půdorys, pohled, řez a razítko. */
export const pultShapes = (): Shape[] => [
  ...planShapes(),
  ...viewShapes(),
  ...sectionShapes(),
  ...titleShapes(),
];

type Op = (o: string, ...args: unknown[]) => PDFOperator;
/** Operátor obsahu; čísla a pole převede na objekty PDF (pole přes kontext dokumentu). */
function opsFor(doc: PDFDocument): Op {
  const conv = (v: unknown): unknown =>
    typeof v === 'number'
      ? PDFNumber.of(Math.round(v * 1e4) / 1e4)
      : Array.isArray(v)
        ? doc.context.obj(v.map(conv) as never)
        : v;
  return (o, ...args) => PDFOperator.of(o as never, args.map(conv) as never);
}
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

function shapeOps(s: Shape, font: { name: string; f: PDFFont }, op: Op): PDFOperator[] {
  const c = rgb(s.color);
  if (s.text) {
    const { str, at, size } = s.text;
    const t = ((s.text.angle ?? 0) * Math.PI) / 180;
    return [
      op('rg', ...c),
      op('BT'),
      op('Tf', PDFName.of(font.name), size),
      op('Tm', Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), ...at),
      op('Tj', font.f.encodeText(str)),
      op('ET'),
    ];
  }
  const path = (s.path ?? []).map(([o, ...a]) => op(o, ...a));
  const style = [op('RG', ...c), op('rg', ...c), op('w', s.width ?? 0.25), op('d', s.dash ?? [], 0)];
  return [op('q'), ...style, ...path, op(s.fill ? 'B' : 'S'), op('Q')];
}

/** PDF z tvarů; layers = hladiny jako volitelný obsah (OCG), jinak bez hladin; image = jen obrázek (sken). */
export async function makePdf(
  shapes: readonly Shape[],
  o: { layers?: boolean; image?: boolean } = {},
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const op = opsFor(doc);
  doc.setProducer('BIM-light test');
  const page = doc.addPage([(420 * 72) / 25.4, (297 * 72) / 25.4]);
  if (o.image) {
    const png = await doc.embedPng(
      svgToPng(
        '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect x="5" y="5" width="30" height="20" fill="#336"/></svg>',
      ),
    );
    page.drawImage(png, { x: 100, y: 100, width: 400, height: 300 });
    return doc.save();
  }
  const f = await doc.embedFont(StandardFonts.Helvetica);
  const font = { name: page.node.newFontDictionary('F1', f.ref).asString().slice(1), f };
  const ocs = o.layers ? layerProps(doc, page.node.Resources(), shapes) : new Map<string, string>();
  const ops: PDFOperator[] = [op('cm', 72 / 25.4, 0, 0, 72 / 25.4, 0, 0)];
  for (const s of shapes) {
    const tag = ocs.get(s.layer);
    if (tag) ops.push(op('BDC', PDFName.of('OC'), PDFName.of(tag)));
    ops.push(...shapeOps(s, font, op));
    if (tag) ops.push(op('EMC'));
  }
  page.pushOperators(op('q'), ...ops, op('Q'));
  return doc.save();
}

/** Hladiny jako skupiny volitelného obsahu: katalog OCProperties + vlastnosti stránky oc1…; vrací hladina → značka. */
function layerProps(
  doc: PDFDocument,
  res: ReturnType<PDFDocument['getPage']>['node']['Resources'] extends () => infer R ? R : never,
  shapes: readonly Shape[],
) {
  const ctx = doc.context;
  const names = [...new Set(shapes.map((s) => s.layer))];
  const refs: PDFRef[] = names.map((n) => ctx.register(ctx.obj({ Type: 'OCG', Name: PDFString.of(n) })));
  doc.catalog.set(PDFName.of('OCProperties'), ctx.obj({ OCGs: refs, D: ctx.obj({ ON: refs, Order: refs }) }));
  res?.set(PDFName.of('Properties'), ctx.obj(Object.fromEntries(refs.map((r, i) => [`oc${i + 1}`, r]))));
  return new Map(names.map((n, i) => [n, `oc${i + 1}`]));
}
