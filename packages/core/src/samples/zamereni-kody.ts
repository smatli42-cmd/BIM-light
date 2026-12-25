// Vymyšlené zaměření, jak ho geodeti odevzdávají (navrh-teren T2): body POINT s malým křížkem, u každého tři texty ve
// třech hladinách (číslo, výška, kód), body na střeše domu, katastrální mapa pod tím a na začátku souboru poznámka.
// Názvy hladin nic neříkají a řádky končí CRLF. Žádné skutečné místo ani soubor geodeta v repu není.
import { dxfEntity, dxfFile, dxfLayer, dxfLine, dxfPoly } from './dxf-ukazka.ts';

export interface CodedPoint {
  readonly no: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly code: string;
}

/** Dům v metrech od středu zaměření. */
const HOUSE = [[-5.5, -4], [5.5, -4], [5.5, 4], [-5.5, 4]] as const; // prettier-ignore
/** Výška svahu mezi kódy HH a DH (m). */
const SLOPE = 1.5;
const cm = (v: number) => Math.round(v * 100) / 100;

/** Body v metrech od středu; `ground` = výška kopce. Na zemi 60, na střeše 10. */
export function codedPoints(ground: (x: number, y: number) => number): CodedPoint[] {
  const out: CodedPoint[] = [];
  const add = (x: number, y: number, dz: number, code: string) => out.push({ no: String(101 + out.length), x, y, z: cm(ground(x, y) + dz), code }); // prettier-ignore
  const low = (y: number) => (y > 13 ? 0 : -SLOPE);
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 8; i++) {
      const [x, y] = [-21 + i * 6 + ((i + j) % 2) * 0.7, -17 + j * 6 + (i % 3) * 0.4];
      if ((Math.abs(x) < 7 && Math.abs(y) < 5.5) || (y > 9 && y < 17)) continue;
      add(x, y, low(y), j === 0 ? 'ASF' : j === 1 ? 'STERK' : 'TEREN');
    }
  for (const [x, y] of HOUSE) add(x + Math.sign(x) * 0.4, y + Math.sign(y) * 0.4, -SLOPE, 'ROH');
  for (const [x, y] of HOUSE) add(x, y, 1.7, 'STRECHA');
  for (const [x, y] of HOUSE) add(x * 0.6, y, 4.4, 'ATIKA');
  for (const x of [-5.5, 5.5]) add(x, 0, 5.2, 'strecha hreben');
  // Horní hrana: první dva body vzal geodet opačně.
  for (const x of [-9, -15, -3, 3, 9, 15]) add(x, 14.2, 0, 'HH');
  for (const x of [-15, -9, -3, 3, 9, 15]) add(x, 12, -SLOPE, 'DH');
  return out;
}

export interface CodedOptions {
  /** Bez hladiny s kódy. */
  readonly bare?: boolean;
  /** Bez poznámky na začátku a s konci řádků LF. */
  readonly plain?: boolean;
}

/** Plochý výkres DXF; střed v S-JTSK (m, záporné souřadnice). */
export function codedDxf(points: readonly CodedPoint[], [e0, n0]: readonly [number, number], o: CodedOptions = {}): string {
  const text = (layer: string, x: number, y: number, value: string) =>
    dxfEntity('TEXT', layer, [10, x], [20, y], [40, 0.2], [1, value], [72, 1], [11, x], [21, y]);
  const out: string[] = [];
  points.forEach((p, i) => {
    const [x, y] = [e0 + p.x, n0 + p.y];
    out.push(dxfEntity('POINT', 'Vrstva 7', [10, x], [20, y], [30, 0]));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) out.push(dxfLine('Vrstva 8', x, y, x + dx / 100, y + dy / 100)); // prettier-ignore
    out.push(text('Vrstva 8', x, y + 0.34, p.no), text('Vrstva 9', x, y + 0.05, p.z.toFixed(2)));
    // Každý jedenáctý kód je odsunutý, aby se nekryl.
    const [dx, dy] = i % 11 === 5 ? [0.12, 0.2] : [0, 0];
    if (!o.bare) out.push(text('Vrstva 10', x + dx, y - 0.34 + dy, p.code));
  });
  const at = (p: CodedPoint) => [e0 + p.x, n0 + p.y] as const;
  const coded = (code: string) => points.filter((p) => p.code === code);
  // Okraj štěrku je skutečná čára, obrys střechy a čára s jediným bodem terén nelámou.
  out.push(dxfPoly('KRESBA', false, ...coded('STERK').map(at)), dxfPoly('KRESBA', true, ...coded('STRECHA').map(at)));
  const one = at(coded('TEREN')[0] as CodedPoint);
  out.push(dxfLine('KRESBA', ...one, one[0] + 2, one[1] + 2));
  // Mapa: hranice parcely vede náhodou přes dva body.
  const road = coded('ASF').map(at);
  out.push(dxfPoly('KN', false, road[0] as readonly [number, number], road[1] as readonly [number, number]));
  for (let k = 0; k < 14; k++) out.push(dxfLine('KN', e0 - 30 + k * 4.3, n0 - 26, e0 - 28 + k * 4.3, n0 + 27));
  const layers = ['Vrstva 7', 'Vrstva 8', 'Vrstva 9', 'Vrstva 10', 'KRESBA', 'KN'].map((n) => dxfLayer(n, 7)).join('');
  const file = dxfFile({ units: 6, layers, entities: out.join('') });
  return o.plain ? file : `999\nvymyšlený převodník\n${file}`.replace(/\n/g, '\r\n');
} // prettier-ignore

/** Tentýž seznam bodů jako text: číslo, Y, X, výška, kód. */
export const codedTxt = (points: readonly CodedPoint[], [e0, n0]: readonly [number, number]): string =>
  points.map((p) => [p.no, cm(-e0 - p.x).toFixed(2), cm(-n0 - p.y).toFixed(2), p.z.toFixed(2), p.code].join(' ')).join('\r\n'); // prettier-ignore
