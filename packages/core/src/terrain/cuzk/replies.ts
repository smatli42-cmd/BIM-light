// Odpovědi služby RÚIAN (hledání, parcely) a ortofota jako cizí vstup: ověřený tvar, počty a rozsah souřadnic.
import { round2 } from '../grid.ts';
import type { JtskBox, JtskPoint, Parcel } from '../types.ts';
import { CuzkError } from './error.ts';
import { insideCz } from './heights.ts';

const MAX_PARCELS = 3000;
const MAX_POINTS = 200_000;

export type Rec = Readonly<Record<string, unknown>>;
export const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
export const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Text UTF-8 bez TextDecoder (základ 9), po kusech kvůli délce. */
export function utf8(bytes: Uint8Array): string {
  let out = '';
  for (const b of bytes)
    out += b < 128 && b !== 37 ? String.fromCharCode(b) : `%${(b | 256).toString(16).slice(1)}`;
  try {
    return decodeURIComponent(out);
  } catch {
    throw new CuzkError('Služba ČÚZK poslala nečitelný text.');
  }
}

/** JSON odpovědi; chybu služba posílá se stavem 200 jako `{ error }`. */
export function json(bytes: Uint8Array): Rec {
  let v: unknown;
  try {
    v = JSON.parse(utf8(bytes));
  } catch {
    v = null;
  }
  if (!isRec(v)) throw new CuzkError('Služba ČÚZK poslala nečekanou odpověď.');
  if (v['error']) throw new CuzkError('Služba ČÚZK dotaz odmítla.');
  // Oříznutá odpověď by se tvářila, že zbylé parcely zanikly.
  const more = isRec(v['properties']) ? v['properties'] : v;
  if (v['exceededTransferLimit'] === true || more['exceededTransferLimit'] === true)
    throw new CuzkError('Ve výřezu je víc prvků, než ČÚZK najednou pošle. Zmenši ho.');
  return v;
}

export interface Place {
  readonly name: string;
  /** Druh místa slovem: „ulice“, „adresa“, „parcela“… */
  readonly kind: string;
  readonly at: JtskPoint;
}

const KINDS: Readonly<Record<string, string>> = {
  Ulice: 'ulice',
  AdresniMisto: 'adresa',
  ParcelaDefinicniBod: 'parcela',
  Parcela: 'parcela',
  StavebniObjekt: 'stavba',
  StavebnihoObjektuDefinicniBod: 'stavba',
  CastObce: 'část obce',
  Obec: 'obec',
  KatastralniUzemi: 'katastrální území',
  MestskyObvodMestskaCastVeStatutarnimMesteAHlavnimMestePraze: 'městská část',
  ZakladniSidelniJednotka: 'část obce',
  Okres: 'okres',
};

/** Nalezená místa v pořadí služby; místo bez souřadnic nebo mimo republiku se vynechá. */
export function readPlaces(bytes: Uint8Array): Place[] {
  const list = json(bytes)['candidates'];
  if (!Array.isArray(list)) throw new CuzkError('Hledání ČÚZK poslalo nečekanou odpověď.');
  return list.slice(0, 20).flatMap((c: unknown) => {
    if (!isRec(c) || typeof c['address'] !== 'string' || !isRec(c['location'])) return [];
    const [e, n] = [num(c['location']['x']), num(c['location']['y'])];
    if (e === null || n === null || !insideCz(e, n)) return [];
    const type = isRec(c['attributes']) ? String(c['attributes']['Type'] ?? '') : '';
    return [
      { name: c['address'].slice(0, 200), kind: KINDS[type] ?? 'místo', at: [round2(e), round2(n)] as const },
    ];
  });
}

/** Obrys (uzavřený poslední bod vypuštěný); méně než 3 body nebo nečísla = null. */
export function ring(v: unknown): JtskPoint[] | null {
  if (!Array.isArray(v)) return null;
  const pts: JtskPoint[] = [];
  for (const p of v as unknown[]) {
    const [e, n] = Array.isArray(p) ? [num(p[0]), num(p[1])] : [null, null];
    if (e === null || n === null || !insideCz(e, n)) return null;
    pts.push([round2(e), round2(n)]);
  }
  const [a, b] = [pts[0], pts.at(-1)];
  if (a && b && pts.length > 1 && a[0] === b[0] && a[1] === b[1]) pts.pop();
  return pts.length >= 3 ? pts : null;
}

export const polygons = (g: unknown): unknown[] => {
  if (!isRec(g) || !Array.isArray(g['coordinates'])) return [];
  if (g['type'] === 'Polygon') return [g['coordinates']];
  return g['type'] === 'MultiPolygon' ? (g['coordinates'] as unknown[]) : [];
};

/**
 * Číslo parcely, jak ho píše katastr. Služba dává jen číslo; kde má území dvě řady, pozná se stavební parcela
 * podle `druhcislovanikod` = 1 a píše se „st. 882“ (navrh-situace 3.3).
 */
const parcelNumber = (p: Rec | null) => {
  const n = p && typeof p['cisloparcely'] === 'string' ? p['cisloparcely'].trim().slice(0, 30) : '';
  return n && p?.['druhcislovanikod'] === 1 && !/^st\b/i.test(n) ? `st. ${n}` : n;
};

/** Místa čísel podle stálého id parcely v katastru; vadný bod se vynechá. */
export function readParcelPoints(bytes: Uint8Array): Map<number, JtskPoint> {
  const list = json(bytes)['features'];
  if (!Array.isArray(list)) throw new CuzkError('Místa čísel parcel přišla v nečekaném tvaru.');
  const out = new Map<number, JtskPoint>();
  for (const f of list as unknown[]) {
    if (!isRec(f) || !isRec(f['properties']) || !isRec(f['geometry'])) continue;
    const id = num(f['properties']['id']);
    const at = f['geometry']['coordinates'];
    const [e, n] = Array.isArray(at) ? [num(at[0]), num(at[1])] : [null, null];
    if (id !== null && e !== null && n !== null && insideCz(e, n)) out.set(id, [round2(e), round2(n)]);
  }
  return out;
}

/** Nepovinné údaje parcely: místo čísla, druh pozemku a způsob využití. */
function details(p: Rec, points: ReadonlyMap<number, JtskPoint> | undefined) {
  const labelAt = points?.get(num(p['id']) ?? -1);
  const [landKind, landUse] = [num(p['druhpozemkukod']), num(p['zpusobyvyuzitipozemku'])];
  return {
    ...(labelAt && { labelAt }),
    ...(landKind !== null && { landKind }),
    ...(landUse !== null && { landUse }),
  };
}

/** Parcely ve výřezu (bez id). Poškozená parcela se vynechá, celá špatná odpověď je chyba. */
export function readParcels(
  bytes: Uint8Array,
  labels?: ReadonlyMap<number, JtskPoint>,
): Omit<Parcel, 'id'>[] {
  const v = json(bytes);
  const list = v['features'];
  if (v['type'] !== 'FeatureCollection' || !Array.isArray(list))
    throw new CuzkError('Parcely přišly v nečekaném tvaru.');
  if (list.length > MAX_PARCELS) throw new CuzkError('Ve výřezu je příliš mnoho parcel, zmenši okolí.');
  let points = 0;
  return (list as unknown[]).flatMap((f) => {
    const p = isRec(f) && isRec(f['properties']) ? f['properties'] : null;
    const number = parcelNumber(p);
    const cadastre = num(p?.['katastralniuzemi']);
    if (!isRec(f) || !p || !number || cadastre === null) return [];
    const more = details(p, labels);
    return polygons(f['geometry']).flatMap((poly) => {
      const rings = Array.isArray(poly) ? (poly as unknown[]).map(ring) : [];
      if (!rings.length || rings.some((r) => !r)) return [];
      points += rings.reduce((s, r) => s + (r as JtskPoint[]).length, 0);
      if (points > MAX_POINTS) throw new CuzkError('Parcely mají příliš mnoho bodů, zmenši okolí.');
      const areaM2 = num(p['vymeraparcely']);
      return [{ number, cadastre, areaM2, origin: 'cuzk' as const, rings: rings as JtskPoint[][], ...more }];
    });
  });
}

/** Zasahuje obrys parcely do výřezu? (stačí obdélníky, parcela navíc nevadí) */
export function touches(p: Pick<Parcel, 'rings'>, b: JtskBox): boolean {
  const outer = p.rings[0] ?? [];
  const range = (k: 0 | 1) =>
    outer.reduce(([a, z], q) => [Math.min(a, q[k]), Math.max(z, q[k])], [Infinity, -Infinity]);
  const [[ex0, ex1], [ny0, ny1]] = [range(0), range(1)] as [[number, number], [number, number]];
  return ex0 <= b.x1 && ex1 >= b.x0 && ny0 <= b.y1 && ny1 >= b.y0;
}

/** Rozměr JPEG z hlavičky SOF; jiný soubor null. */
export function jpegSize(b: Uint8Array): { w: number; h: number } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1] as number;
    const len = ((b[i + 2] as number) << 8) | (b[i + 3] as number);
    const sof = m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;
    const u16 = (k: number) => ((b[k] as number) << 8) | (b[k + 1] as number);
    if (sof) return { h: u16(i + 5), w: u16(i + 7) };
    i += 2 + len;
  }
  return null;
}
