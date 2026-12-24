// Odpovědi RÚIAN pro situaci (navrh-situace 3.3): katastrální území, budovy, ulice a adresy. Cizí vstup: vadný prvek se
// vynechá, celá špatná odpověď je chyba.
import { round2 } from '../grid.ts';
import type { CadastreArea, JtskBox, JtskPoint, SiteNames } from '../types.ts';
import { clipLine } from './dxf-map.ts';
import { CuzkError } from './error.ts';
import { insideCz } from './heights.ts';
import { isRec, json, num, polygons, ring, type Rec } from './replies.ts';

const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 100) : '');

function features(bytes: Uint8Array, what: string): { p: Rec; g: unknown }[] {
  const list = json(bytes)['features'];
  if (!Array.isArray(list)) throw new CuzkError(`${what} v nečekaném tvaru.`);
  return (list as unknown[]).flatMap((f) =>
    isRec(f) && isRec(f['properties']) ? [{ p: f['properties'], g: f['geometry'] }] : [],
  );
}

/** Katastrální území výřezu; bez údaje se mapa bere jako nedigitální. */
export const readAreas = (bytes: Uint8Array): CadastreArea[] =>
  features(bytes, 'Katastrální území přišla').flatMap(({ p }) => {
    const [code, name] = [num(p['kod']), text(p['nazev'])];
    return code !== null && code >= 100_000 && code <= 999_999 && name
      ? [{ code, name, digital: String(p['existujedigitalnimapa']) === '1' }]
      : [];
  });

/** Budovy: každá část obrysy, první vnější. */
export const readBuildings = (bytes: Uint8Array): JtskPoint[][][] =>
  features(bytes, 'Budovy přišly').flatMap(({ g }) =>
    polygons(g).flatMap((poly) => {
      const rings = Array.isArray(poly) ? (poly as unknown[]).map(ring) : [];
      return rings.length && rings.every((r) => r) ? [rings as JtskPoint[][]] : [];
    }),
  );

const point = (v: unknown): JtskPoint | null => {
  const [e, n] = Array.isArray(v) ? [num(v[0]), num(v[1])] : [null, null];
  return e !== null && n !== null && insideCz(e, n) ? [round2(e), round2(n)] : null;
};

const pathsOf = (g: unknown): unknown[] => {
  if (!isRec(g) || !Array.isArray(g['coordinates'])) return [];
  if (g['type'] === 'LineString') return [g['coordinates']];
  return g['type'] === 'MultiLineString' ? (g['coordinates'] as unknown[]) : [];
};

const near = (a: JtskPoint | undefined, b: JtskPoint | undefined) =>
  !!a && !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02;

/** Úseky ulice spojené konci k sobě (služba je dává od křižovatky ke křižovatce). */
export function joinPaths(paths: readonly (readonly JtskPoint[])[]): JtskPoint[][] {
  const left = paths.map((p) => [...p]);
  const out: JtskPoint[][] = [];
  while (left.length) {
    let line = left.shift() as JtskPoint[];
    for (let i = 0; i < left.length;) {
      const next = left[i] as JtskPoint[];
      const back = [...next].reverse();
      if (near(line.at(-1), next[0])) line = [...line, ...next.slice(1)];
      else if (near(line.at(-1), next.at(-1))) line = [...line, ...back.slice(1)];
      else if (near(line[0], next.at(-1))) line = [...next, ...line.slice(1)];
      else if (near(line[0], next[0])) line = [...back, ...line.slice(1)];
      else {
        i++;
        continue;
      }
      left.splice(i, 1);
      i = 0;
    }
    out.push(line);
  }
  return out;
}

/** Osy ulic oříznuté výřezem, ať název zůstane na mapě. */
export const readStreets = (bytes: Uint8Array, box: JtskBox): SiteNames['streets'] =>
  features(bytes, 'Ulice přišly').flatMap(({ p, g }) => {
    const name = text(p['nazev']);
    const paths = pathsOf(g).flatMap((path) => {
      const pts = Array.isArray(path) ? (path as unknown[]).map(point) : [];
      return pts.length > 1 && pts.every((q) => q) ? [pts as JtskPoint[]] : [];
    });
    return name ? joinPaths(paths).flatMap((l) => clipLine(l, box).map((line) => ({ name, line }))) : [];
  });

/** Čísla domů: popisné, za lomítkem orientační („560/37a“). */
export const readAddresses = (bytes: Uint8Array): SiteNames['addresses'] =>
  features(bytes, 'Adresy přišly').flatMap(({ p, g }) => {
    const at = isRec(g) ? point(g['coordinates']) : null;
    const [house, street] = [num(p['cislodomovni']), num(p['cisloorientacni'])];
    if (!at || house === null) return [];
    const more = street === null ? '' : `/${street}${text(p['cisloorientacnipismeno'])}`;
    return [{ text: `${house}${more}`, at }];
  });
