// Vymyšlené PDF pro testy PM4 (navrh-pdf-podklad 6.2, část 9): pult 3000 × 700 × 750 s rohem R 100 vpředu
// vlevo, boky 18 mm (v půdorysu pod deskou, nekreslené), 14 lamel 20 × 40 v rozteči 200 před přední hranou.
// Měřítko 1:25 na A3; jedna kóta je přepsaná (2000, odměřeno 1950). Vše smyšlené.
import { dimCol, dimRow } from './test-pdf-pm2.ts';
import { arcOps, poly, rect, titleShapes, type PathOp, type Shape } from './test-pdf.ts';

const BLUE = '#0000ff';
const POPIS = { layer: 'POPIS', color: '#000000' };
const label = (str: string, at: readonly [number, number], size = 2.5): Shape => ({
  ...POPIS,
  text: { str, at, size },
});
const s = (path: PathOp[], layer = 'NABYTEK', color = BLUE): Shape => ({ layer, color, path });

/** Počátek půdorysu (levý přední roh desky) a pohledu (levý dolní roh) v mm papíru. */
export const PM4_PLAN = { x: 30, y: 180 } as const;
export const PM4_VIEW = { x: 200, y: 120 } as const;
const K = 25;

/** Půdorys: deska s rohem R 100 (4 mm papíru), lamely 0,8 × 1,6 v rozteči 8 od x 160. */
function planShapes(): Shape[] {
  const { x, y } = PM4_PLAN;
  const desk: PathOp[] = [
    ['m', x, y + 4],
    ...arcOps([x + 4, y + 4], 4, 180, 270),
    ...poly([x + 120, y], [x + 120, y + 28], [x, y + 28]).map((o) => ['l', ...o.slice(1)] as PathOp),
    ['h'],
  ];
  const slats = Array.from({ length: 14 }, (_, i) => {
    const sx = x + 6.4 + i * 8;
    return poly([sx, y], [sx, y - 1.6], [sx + 0.8, y - 1.6], [sx + 0.8, y]);
  }).flat();
  return [
    s(desk),
    s(slats),
    ...dimRow([x, x + 40, x + 118], y - 8, K, [1000, 2000]),
    ...dimRow([x, x + 120], y - 14, K),
    ...dimCol([y, y + 28], x + 126, K),
    label('PUDORYS 1:25', [x, y + 31], 4),
  ];
}

/** Pohled zepředu: deska 25 nahoře, boky 18 do výšky 725, lamely od 50 do 700. */
function viewShapes(): Shape[] {
  const { x, y } = PM4_VIEW;
  const slats = Array.from({ length: 14 }, (_, i) => rect(x + 6.4 + i * 8, y + 2, 0.8, 26)).flat();
  return [
    s(
      [...rect(x, y + 29, 120, 1), ...rect(x, y, 0.72, 29), ...rect(x + 119.28, y, 0.72, 29)],
      'POHLEDY',
      '#000000',
    ),
    s(slats, 'POHLEDY', '#000000'),
    ...dimRow([x, x + 120], y - 8, K),
    ...dimCol([y, y + 30], x - 10, K),
    label('POHLED ZEPREDU 1:25', [x, y + 33], 4),
  ];
}

/** Legenda: díly a materiály. */
function legendShapes(): Shape[] {
  const rows = [
    ['1', 'Deska', 'MDF 25 mm'],
    ['2', 'Bok', 'MDF 18 mm'],
    ['3', 'Lamela', 'dub 20 x 40'],
  ];
  return [
    { ...POPIS, path: [...rect(198, 62, 92, 22), ...poly([198, 76], [290, 76])] },
    label('SPECIFIKACE', [200, 86], 4),
    ...rows.flatMap((r, i) => r.map((t, j) => label(t, [200 + ([0, 8, 30][j] ?? 0), 78 - i * 6]))),
  ];
}

/** List PM4: půdorys, pohled zepředu, legenda a razítko. */
export const pultPm4Shapes = (): Shape[] => [
  ...planShapes(),
  ...viewShapes(),
  ...legendShapes(),
  ...titleShapes(),
];
