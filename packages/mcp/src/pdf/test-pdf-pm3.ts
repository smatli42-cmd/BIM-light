// Vymyšlené PDF pro testy PM3 (navrh-pdf-podklad 5, část 9): pult recepce z test-pdf.ts doplněný o lamely
// přiražené k přední hraně desky (T-styky, rozteč 80), pohled se 14 lamelami, řez s deskou 25 mm, značku
// řezu A v půdorysu a legendu (specifikace dílů). Měřítko 1:25 na A3. Vše smyšlené.
import { planShapes, poly, rect, titleShapes, type Shape } from './test-pdf.ts';

const BLUE = '#0000ff';
const POPIS = { layer: 'POPIS', color: '#000000' };
const label = (str: string, at: readonly [number, number], size = 2.5): Shape => ({
  ...POPIS,
  text: { str, at, size },
});

/** Lamely 20 × 40 v rozteči 80 (0,8 × 1,6 mm papíru, rozteč 3,2) přiražené k přední hraně desky y = 180. */
function planSlats(): Shape[] {
  const u = Array.from({ length: 14 }, (_, i) => {
    const x = 36 + i * 3.2;
    return poly([x, 180], [x, 178.4], [x + 0.8, 178.4], [x + 0.8, 180]);
  }).flat();
  return [{ layer: 'NABYTEK', color: BLUE, path: u }];
}

/** Značka řezu A–A: krátké čáry a písmena nad a pod půdorysem. */
function sectionMark(): Shape[] {
  return [
    { ...POPIS, width: 0.5, path: [...poly([130, 169], [130, 173]), ...poly([130, 253], [130, 257])] },
    label('A', [131.5, 168]),
    label('A', [131.5, 256]),
  ];
}

function viewShapes(): Shape[] {
  const slats = Array.from({ length: 14 }, (_, i) => rect(202 + i * 3.2, 182, 0.8, 26)).flat();
  return [
    { layer: 'POHLEDY', color: '#000000', path: rect(200, 180, 120, 30) },
    { layer: 'POHLEDY', color: '#000000', path: slats },
    { ...POPIS, text: { str: 'POHLED 1:25', at: [200, 213], size: 4 } },
  ];
}

/** Řez: deska 25 mm (1 mm papíru), bok 50 mm, podlaha. */
function sectionShapes(): Shape[] {
  const hatch = Array.from({ length: 6 }, (_, i) => poly([32 + i * 4, 89], [33 + i * 4, 90])).flat();
  return [
    { layer: 'NABYTEK', color: BLUE, path: [...rect(30, 89, 28, 1), ...rect(30, 60, 2, 29)] },
    { layer: 'SRAFY', color: '#808080', path: hatch },
    { layer: 'STENY', color: '#000000', width: 0.5, path: poly([20, 60], [70, 60]) },
    { ...POPIS, text: { str: 'REZ A-A 1:25', at: [30, 93], size: 4 } },
  ];
}

/** Legenda: nadpis a tabulka dílů (číslo, název, materiál). */
function legendShapes(): Shape[] {
  const rows = [
    ['1', 'Deska', 'MDF 25 mm'],
    ['2', 'Lamela', 'dub 20 x 40'],
    ['3', 'Bok', 'MDF 50 mm'],
  ];
  return [
    { ...POPIS, path: [...rect(198, 72, 92, 22), ...poly([198, 86], [290, 86])] },
    label('SPECIFIKACE', [200, 96], 4),
    ...rows.flatMap((r, i) => r.map((s, j) => label(s, [200 + ([0, 8, 30][j] ?? 0), 88 - i * 6]))),
  ];
}

/** List PM3: půdorys s lamelami a značkou řezu, pohled, řez, legenda a razítko. */
export const pultPm3Shapes = (): Shape[] => [
  ...planShapes(),
  ...planSlats(),
  ...sectionMark(),
  ...viewShapes(),
  ...sectionShapes(),
  ...legendShapes(),
  ...titleShapes(),
];
