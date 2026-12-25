// Obrázky funkcí nábytku podle schválené makety (docs/navrh-menu-nabytku/kresby.js, 26. 12. 2026): řetězce SVG
// na ploše 76 × 60 bodů. Šedé = co už stojí, modré = co funkce přidá nebo změní. Barvy a tloušťky drží třídy
// v styles/cabinet-menu-pics.css, tady nejsou žádné. Tenhle soubor jsou základní tvary.
export type P2 = readonly [number, number];
export type Draw = () => string;
export type PicSet = Record<string, Draw>;

/** Zápis obrázků do sady: `def('pricka', () => …)`. */
export const into = (set: PicSet) => (name: string, f: Draw) => void (set[name] = f);
/** Seznam dvojic čísel (typ dvojic místo obyčejných polí). */
export const pairs = (...a: P2[]): readonly P2[] => a;

export const n1 = (v: number) => Math.round(v * 10) / 10;
export const pt = (p: P2) => p.map(n1).join(' ');
export const pg = (pts: readonly P2[], c: string) => `<path class="${c}" d="M${pts.map(pt).join('L')}Z"/>`;
export const R = (x: number, y: number, w: number, h: number, c: string, r = 0) =>
  `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(Math.max(0, w))}" height="${n1(Math.max(0, h))}" class="${c}"${r ? ` rx="${r}"` : ''}/>`;
export const L = (x1: number, y1: number, x2: number, y2: number, c: string) =>
  `<path class="${c}" d="M${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}"/>`;
export const D = (d: string, c: string) => `<path class="${c}" d="${d}"/>`;
export const E = (x: number, y: number, rx: number, ry: number, c: string) =>
  `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${rx}" ry="${ry}" class="${c}"/>`;
export const T = (x: number, y: number, s: string, c = 'tx') =>
  `<text x="${n1(x)}" y="${n1(y)}" class="${c}" text-anchor="middle">${s}</text>`;

/** Dvojitá šipka (vodorovně nebo svisle); both = 0 jen na konci. */
export function arr(x1: number, y1: number, x2: number, y2: number, both = 1): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = (x: number, y: number, q: number) =>
    [0.5, -0.5]
      .map((o) => `M${n1(x)} ${n1(y)}L${n1(x - 4 * Math.cos(q + o))} ${n1(y - 4 * Math.sin(q + o))}`)
      .join('');
  const back = both ? head(x1, y1, a + Math.PI) : '';
  return D(`M${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}${head(x2, y2, a)}${back}`, 'ar');
}

/** Odlesk skla v obdélníku. */
export const shine = (x: number, y: number, w: number, h: number) =>
  [0, 5, 10]
    .map((q) => {
      const [px, py] = [x + w * 0.62 + q * 0.5, y + h * 0.18 + q * 0.6];
      return L(px, py, px - 9, py + 11, 'th');
    })
    .join('');

/** Tentýž obrázek pod jiným jménem. */
export const same =
  (set: PicSet, name: string): Draw =>
  () =>
    set[name]?.() ?? '';
