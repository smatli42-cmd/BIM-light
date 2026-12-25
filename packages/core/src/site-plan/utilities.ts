// Přípojky a přeložky nakreslené v programu (navrh-situace kap. 4 a 7, S3): název, délka a pozemky, přes které vedou. Nic
// z toho se neukládá, počítá se z trasy (základ 4).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { JtskPoint, NetworkLayer, Parcel, SiteUtility } from '../terrain/types.ts';
import { insideRings } from './geometry.ts';

const CONNECTION: Readonly<Record<NetworkLayer, string>> = {
  water: 'Vodovodní přípojka',
  sewer: 'Kanalizační přípojka',
  power: 'Přípojka NN',
  telecom: 'Sdělovací přípojka',
  gas: 'Plynovodní přípojka',
  heat: 'Teplovodní přípojka',
};
const RELOCATION: Readonly<Record<NetworkLayer, string>> = {
  water: 'Přeložka vodovodu',
  sewer: 'Přeložka kanalizace',
  power: 'Přeložka elektřiny',
  telecom: 'Přeložka sdělovacího vedení',
  gas: 'Přeložka plynovodu',
  heat: 'Přeložka teplovodu',
};

/** „Vodovodní přípojka“, „Přeložka plynovodu“ */
export function utilityName(u: Pick<SiteUtility, 'kind' | 'purpose' | 'zoneKey'>): string {
  if (u.purpose === 'relocation') return RELOCATION[u.kind];
  const high = u.kind === 'power' && !['power-ground', 'power-air-low'].includes(u.zoneKey ?? 'power-ground');
  return high ? 'Elektrická přípojka' : CONNECTION[u.kind];
}

/** Název uprostřed věty: malé písmeno na začátku. */
export const utilityWord = (u: Parameters<typeof utilityName>[0]): string => {
  const name = utilityName(u);
  return name.charAt(0).toLocaleLowerCase('cs') + name.slice(1);
};

const step = (a: JtskPoint, b: JtskPoint) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Délka trasy v půdorysu (m). */
export const utilityLength = (u: Pick<SiteUtility, 'points'>): number =>
  u.points.slice(1).reduce((sum, p, i) => sum + step(u.points[i] as JtskPoint, p), 0);

/** Kratší úsek přes parcelu je dotyk hranice, ne vedení přes pozemek (m). */
const MIN_CROSSING = 0.1;

/** Místa (0 až 1) na úsečce, kde protíná hrany obrysů. */
function cuts(a: JtskPoint, b: JtskPoint, rings: Parcel['rings']): number[] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const out = [0, 1];
  for (const r of rings)
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length] as JtskPoint;
      const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
      const det = dx * ey - dy * ex;
      if (!det) return;
      const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / det;
      const k = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / det;
      if (t > 0 && t < 1 && k >= 0 && k <= 1) out.push(t);
    });
  return out.sort((x, y) => x - y);
}

/** Délka trasy uvnitř parcely (m). */
export function lengthInside(u: Pick<SiteUtility, 'points'>, p: Pick<Parcel, 'rings'>): number {
  const rings = p.rings.map((r) => r.map(([x, y]) => ({ x, y })));
  return u.points.slice(1).reduce((sum, b, i) => {
    const a = u.points[i] as JtskPoint;
    const at = cuts(a, b, p.rings);
    const inside = at.slice(1).reduce((n, t, j) => {
      const from = at[j] as number;
      const mid = (from + t) / 2;
      const on = insideRings({ x: a[0] + (b[0] - a[0]) * mid, y: a[1] + (b[1] - a[1]) * mid }, rings);
      return on ? n + t - from : n;
    }, 0);
    return sum + inside * step(a, b);
  }, 0);
}

export interface Crossing {
  readonly utility: SiteUtility;
  readonly parcel: Parcel;
  /** Délka vedení na pozemku (m). */
  readonly length: number;
}

let last: { key: readonly unknown[]; list: readonly Crossing[] } | null = null;

/** Které vedení vede přes který pozemek a kolik metrů. */
export function crossings(m: Model): readonly Crossing[] {
  const { utilities = [], parcels = [] } = m.site ?? {};
  const key = [m.site?.utilities, m.site?.parcels];
  if (last?.key.every((v, i) => v === key[i])) return last.list;
  const list = utilities.flatMap((utility) =>
    parcels.flatMap((parcel) => {
      const length = lengthInside(utility, parcel);
      return length >= MIN_CROSSING ? [{ utility, parcel, length }] : [];
    }),
  );
  last = { key, list };
  return list;
}

/** Pozemky pod vedením, které ještě nejsou řešené ani dotčené; označí je uživatel. */
export function suggestedAffected(m: Model): readonly Id[] {
  const open = crossings(m).filter(({ parcel: { role } }) => role !== 'subject' && role !== 'affected');
  return [...new Set(open.map((c) => c.parcel.id))];
}

/** Čím je pozemek dotčený vedením: „vodovodní přípojka, přípojka NN“; nic = prázdný text. */
export const crossedBy = (m: Model, parcelId: Id): string =>
  [...new Set(crossings(m).flatMap((c) => (c.parcel.id === parcelId ? [utilityWord(c.utility)] : [])))].join(
    ', ',
  );
