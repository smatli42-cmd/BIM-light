// Vymyšlené PDF pro testy PM2 (navrh-pdf-podklad 4.4, část 9): „psací stůl“ 1600 × 800, výška 750, v měřítku
// 1:20 na A3. Kóty jako z CADu: kótovací čára přesahuje značky, vynášecí čáry, šikmé čárky; jedna kóta je
// přepsaná (1050 místo 1000). Měřítko nese jen razítko, nadpisy pohledů ho nemají. Vše smyšlené.
import { poly, rect, type PathOp, type Shape } from './test-pdf.ts';

const KOTY = { layer: 'KOTY', color: '#008000' };
const H = 2.5;
/** Šířka čísla v Helvetice (číslice 0,556 em). */
const width = (str: string) => str.length * H * 0.556;

/** Vodorovná řetězová kóta: značky xs na výšce y, vynášecí čáry nahoru k objektu. */
export function dimRow(
  xs: readonly number[],
  y: number,
  scale: number,
  values: readonly number[] = [],
): Shape[] {
  const x0 = xs[0] as number;
  const x1 = xs[xs.length - 1] as number;
  const out: Shape[] = [{ ...KOTY, path: poly([x0 - 1.4, y], [x1 + 1.4, y]) }];
  for (const x of xs) {
    out.push({ ...KOTY, path: poly([x, y - 1.5], [x, y + 6]) });
    out.push({ ...KOTY, path: poly([x - 1, y - 1], [x + 1, y + 1]) });
  }
  xs.slice(1).forEach((x, i) => {
    const a = xs[i] as number;
    const str = String(values[i] ?? Math.round((x - a) * scale));
    out.push({ ...KOTY, text: { str, at: [(a + x) / 2 - width(str) / 2, y + 0.8], size: H } });
  });
  return out;
}

/** Svislá kóta: značky ys na x, vynášecí čáry doprava k objektu, text otočený o 90° vlevo od čáry. */
export function dimCol(ys: readonly number[], x: number, scale: number): Shape[] {
  const y0 = ys[0] as number;
  const y1 = ys[ys.length - 1] as number;
  const out: Shape[] = [{ ...KOTY, path: poly([x, y0 - 1.4], [x, y1 + 1.4]) }];
  for (const y of ys) {
    out.push({ ...KOTY, path: poly([x - 1.5, y], [x + 6, y]) });
    out.push({ ...KOTY, path: poly([x - 1, y - 1], [x + 1, y + 1]) });
  }
  ys.slice(1).forEach((y, i) => {
    const a = ys[i] as number;
    const str = String(Math.round((y - a) * scale));
    out.push({ ...KOTY, text: { str, at: [x - 0.8, (a + y) / 2 - width(str) / 2], size: H, angle: 90 } });
  });
  return out;
}

const desk = (...paths: PathOp[][]): Shape[] =>
  paths.map((path) => ({ layer: 'NABYTEK', color: '#0000ff', path }));
const label = (str: string, at: readonly [number, number]): Shape => ({
  layer: 'POPIS',
  color: '#000000',
  text: { str, at, size: 4 },
});

/** Půdorys: deska 1600 × 800 (80 × 40 mm), zásuvkový kontejner; kóty 600 + 1050 (přepsaná) a 1600, 800. */
function planShapes(): Shape[] {
  return [
    ...desk(rect(40, 150, 80, 40), rect(40, 152, 28, 36)),
    ...dimRow([40, 70, 120], 140, 20, [600, 1050]),
    ...dimRow([40, 120], 132, 20),
    ...dimCol([150, 190], 30, 20),
    label('PUDORYS', [40, 197]),
  ];
}

/** Pohled: deska a nohy, výška 750 (37,5 mm). */
function viewShapes(): Shape[] {
  return [
    ...desk(rect(200, 185, 80, 2.5), rect(202, 150, 3, 35), rect(275, 150, 3, 35)),
    ...dimRow([200, 280], 140, 20),
    ...dimCol([150, 187.5], 190, 20),
    label('POHLED A', [200, 195]),
  ];
}

function titleShapes(): Shape[] {
  const t = (str: string, y: number): Shape => ({
    layer: 'RAZITKO',
    color: '#000000',
    text: { str, at: [325, y], size: 2.5 },
  });
  return [
    { layer: 'RAZITKO', color: '#000000', path: [...rect(10, 10, 400, 277), ...rect(320, 15, 85, 40)] },
    t('Zakazka: Psaci stul', 46),
    t('Meritko 1:20', 36),
    t('Format A3', 24),
  ];
}

/** Celý list stolu: půdorys, pohled a razítko. */
export const stulShapes = (): Shape[] => [...planShapes(), ...viewShapes(), ...titleShapes()];
