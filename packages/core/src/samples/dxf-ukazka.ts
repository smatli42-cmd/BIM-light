// Vymyšlený soubor DXF pro ukázku a testy importu značek (Z4): knihovna „výrobce“ se třemi pohledy na WC,
// ramínkem (vnořený háček, volná křivka) a postavou. Zapisuje se tady, žádná cizí data v repu nejsou.

type Row = readonly [number, string | number];
const rows = (...r: Row[]): string => r.map(([c, v]) => `${c}\n${v}\n`).join('');

/** Diakritika jako \U+XXXX (soubor zůstane v ASCII). */
export const dxfText = (s: string): string =>
  s.replace(/[^ -~]/g, (ch) => `\\U+${ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`);

export const dxfEntity = (type: string, layer: string, ...r: Row[]): string =>
  rows([0, type], [8, dxfText(layer)], ...r);

export const dxfLine = (layer: string, x1: number, y1: number, x2: number, y2: number): string =>
  dxfEntity('LINE', layer, [10, x1], [20, y1], [11, x2], [21, y2]);
export const dxfCircle = (layer: string, x: number, y: number, r: number): string =>
  dxfEntity('CIRCLE', layer, [10, x], [20, y], [40, r]);
/** Lomená čára; vrchol = x, y a případně vyboulení úseku za ním. */
export const dxfPoly = (layer: string, closed: boolean, ...pts: (readonly [number, number, number?])[]) =>
  dxfEntity(
    'LWPOLYLINE',
    layer,
    [90, pts.length],
    [70, closed ? 1 : 0],
    ...pts.flatMap(([x, y, b]): Row[] => [[10, x], [20, y], ...(b ? [[42, b] as const] : [])]),
  );
export const dxfInsert = (block: string, x: number, y: number, ...extra: Row[]): string =>
  dxfEntity('INSERT', '0', [2, dxfText(block)], [10, x], [20, y], ...extra);
export const dxfBlock = (name: string, body: string, x = 0, y = 0): string =>
  rows([0, 'BLOCK'], [8, '0'], [2, dxfText(name)], [70, 0], [10, x], [20, y]) +
  body +
  rows([0, 'ENDBLK'], [8, '0']);
/** Hladina: barva ACI (záporná = vypnutá), tloušťka v setinách mm, typ čáry. */
export const dxfLayer = (name: string, aci: number, weight = -3, lineType = 'CONTINUOUS', frozen = false) =>
  rows([0, 'LAYER'], [2, dxfText(name)], [70, frozen ? 1 : 0], [62, aci], [6, lineType], [370, weight]);

/** Celý soubor (AC1015 = AutoCAD 2000); `units` = $INSUNITS (0 neuvedeno, 4 mm, 5 cm, 6 m). */
export function dxfFile(o: { units?: number; layers?: string; blocks?: string; entities?: string }): string {
  const section = (name: string, body: string) =>
    rows([0, 'SECTION'], [2, name]) + body + rows([0, 'ENDSEC']);
  const vars = rows([9, '$ACADVER'], [1, 'AC1015'], [9, '$DWGCODEPAGE'], [3, 'ANSI_1250']);
  return (
    section('HEADER', vars + (o.units ? rows([9, '$INSUNITS'], [70, o.units]) : '')) +
    section('TABLES', rows([0, 'TABLE'], [2, 'LAYER']) + (o.layers ?? '') + rows([0, 'ENDTAB'])) +
    section('BLOCKS', o.blocks ?? '') +
    section('ENTITIES', o.entities ?? '') +
    rows([0, 'EOF'])
  );
}

const Q = Math.tan(Math.PI / 8);
const O = 'OBRYS';
const D = 'DETAIL';

const wcTop =
  dxfPoly(O, true, [-180, 0], [180, 0], [180, 170], [-180, 170]) +
  dxfPoly(O, true, [-180, 200], [180, 200], [180, 500, 1], [-180, 500]) +
  dxfEntity('ELLIPSE', D, [10, 0], [20, 440], [11, 0], [21, 190], [40, 0.65], [41, 0], [42, 6.283185307]) +
  dxfCircle(D, 0, 85, 25) +
  dxfEntity('TEXT', 'POPIS', [10, 0], [20, 300], [40, 100], [1, 'WC']);
const wcFront =
  dxfPoly(O, true, [-180, 400], [180, 400], [180, 780], [-180, 780]) +
  dxfPoly(O, true, [-180, 330, Q], [-110, 60], [110, 60, Q], [180, 330], [180, 400], [-180, 400]) +
  dxfLine(D, -180, 380, 180, 380) +
  dxfLine('OSA', 0, 0, 0, 850);
const wcSide =
  dxfPoly(O, true, [0, 400], [170, 400], [170, 780], [0, 780]) +
  dxfPoly(O, true, [0, 60], [260, 60, Q], [680, 330], [680, 400], [0, 400]) +
  dxfEntity(
    'HATCH',
    'VYPLN',
    [10, 0],
    [20, 0],
    [30, 0],
    [2, 'SOLID'],
    [70, 1],
    [71, 0],
    [91, 1],
    [92, 2],
    [72, 0],
    [73, 1],
    [93, 4],
    [10, 0],
    [20, 380],
    [10, 680],
    [20, 380],
    [10, 680],
    [20, 400],
    [10, 0],
    [20, 400],
    [97, 0],
    [75, 0],
    [76, 1],
    [98, 0],
  );
const hook = dxfEntity('ARC', O, [10, 0], [20, 30], [40, 30], [50, 270], [51, 180]);
const hanger =
  dxfEntity(
    'SPLINE',
    O,
    [70, 8],
    [71, 3],
    [72, 11],
    [73, 7],
    ...[0, 0, 0, 0, 1, 2, 3, 4, 4, 4, 4].map((k): Row => [40, k]),
    ...(
      [
        [-220, 20],
        [-200, 45],
        [-110, 80],
        [0, 170],
        [110, 80],
        [200, 45],
        [220, 20],
      ] as const
    ).flatMap(([x, y]): Row[] => [
      [10, x],
      [20, y],
      [30, 0],
    ]),
  ) +
  dxfLine(O, -220, 20, 220, 20) +
  dxfInsert('hacek', 0, 125);
const man =
  dxfCircle(O, 0, 1640, 110) +
  dxfPoly(O, false, [0, 1530], [0, 850], [-160, 0]) +
  dxfLine(O, 0, 850, 160, 0) +
  dxfPoly(O, false, [-330, 850, 0.15], [0, 1450, 0.15], [330, 850]);

/** Knihovna značek „výrobce“: pět bloků vložených ve výkresu vedle sebe, hladina POPIS vypnutá, těleso navíc. */
export const UKAZKA_DXF: string = dxfFile({
  units: 4,
  layers:
    dxfLayer(O, 7, 35) +
    dxfLayer(D, 1, 18) +
    dxfLayer('OSA', 5, 13, 'CENTER') +
    dxfLayer('VYPLN', 9) +
    dxfLayer('POPIS', -3),
  blocks:
    dxfBlock('WC_pudorys', wcTop) +
    dxfBlock('WC_pohled', wcFront) +
    dxfBlock('WC_bok', wcSide) +
    dxfBlock('hacek', hook) +
    dxfBlock('Ramínko – pohled', hanger) +
    dxfBlock('Muž – zepředu', man),
  entities:
    dxfInsert('WC_pudorys', 0, 0) +
    dxfInsert('WC_pohled', 1000, 0) +
    dxfInsert('WC_bok', 2000, 0) +
    dxfInsert('Ramínko – pohled', 3500, 0) +
    dxfInsert('Muž – zepředu', 4500, 0) +
    dxfEntity('3DSOLID', '0'),
});
