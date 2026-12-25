// Pozemky pro tabulku (navrh-situace 6.6): vztah ke stavbě, čím je pozemek dotčený a parcely v okolí. Co jde spočítat
// z hranic, doplní program; vlastní text uživatele má přednost. Vlastníka píše jen uživatel.
import type { Model } from '../model/types.ts';
import type { JtskPoint, Parcel, ParcelRole } from '../terrain/types.ts';
import { innerPoint, sharedLength } from './geometry.ts';
import { HOUSE_NUMBER, siteHouse } from './house.ts';
import { crossedBy } from './utilities.ts';
import { landKindName, landUseName } from './land.ts';

export const RELATION_NAMES: Readonly<Record<ParcelRole | 'around', string>> = {
  subject: 'řešený',
  affected: 'dotčený',
  neighbour: 'sousední',
  around: 'okolí',
};

/** Parcely do této vzdálenosti (m) od řešeného pozemku jsou „okolí“. */
const AROUND = 20;

export interface PlotRow {
  readonly parcel: Parcel;
  readonly relation: ParcelRole | 'around';
  /** Čím je dotčený: text uživatele, jinak spočítaný. */
  readonly effect: string;
}

type P2 = readonly [number, number];

const toSegment = ([x, y]: P2, [ax, ay]: P2, [bx, by]: P2): number => {
  const [dx, dy] = [bx - ax, by - ay];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};

/** Vzdálenost obrysů dvou parcel (m); nad `limit` stačí odhad. */
function gap(a: Parcel, b: Parcel, limit: number): number {
  const [ra, rb] = [a.rings[0] ?? [], b.rings[0] ?? []];
  const range = (r: readonly P2[], k: 0 | 1) => [Math.min(...r.map((p) => p[k])), Math.max(...r.map((p) => p[k]))] as const; // prettier-ignore
  for (const k of [0, 1] as const) {
    const [[a0, a1], [b0, b1]] = [range(ra, k), range(rb, k)];
    if (b0 - a1 > limit || a0 - b1 > limit) return Infinity;
  }
  const one = (r: readonly P2[], s: readonly P2[]) =>
    Math.min(...r.flatMap((p) => s.map((q, i) => toSegment(p, q, s[(i + 1) % s.length] as P2))));
  return Math.min(one(ra, rb), one(rb, ra));
}

/** Silnice a ostatní komunikace (způsob využití podle katastru, land.ts). */
const isStreet = (p: Parcel) => p.landUse !== undefined && p.landUse >= 15 && p.landUse <= 17;
const touching = (p: Parcel, list: readonly Parcel[]) =>
  list.reduce((s, o) => s + sharedLength(o.rings, p.rings), 0);

/** Čím je pozemek dotčený, pokud to uživatel nenapsal. */
function autoEffect(m: Model, p: Parcel, own: readonly Parcel[], streets: readonly Parcel[]): string {
  if (p.role === 'subject') return siteHouse(m) ? `stavba ${HOUSE_NUMBER}` : '';
  const lines = crossedBy(m, p.id);
  if (lines) return lines;
  const shared = touching(p, own);
  if (shared >= 0.5) return `společná hranice ${Math.round(shared)} m`;
  return !p.role && touching(p, streets) >= 0.5 ? 'přes ulici' : '';
}

const ORDER = ['subject', 'affected', 'neighbour', 'around'] as const;
let last: { key: readonly unknown[]; rows: readonly PlotRow[] } | null = null;

/** Řešený, dotčené a sousední pozemky a neoznačené parcely do 20 m od řešeného. */
export function plotRows(m: Model): readonly PlotRow[] {
  const parcels = m.site?.parcels ?? [];
  const key = [parcels, siteHouse(m), m.site?.utilities];
  if (last?.key.every((v, i) => v === key[i])) return last.rows;
  const own = parcels.filter((p) => p.role === 'subject');
  const streets = parcels.filter((p) => !own.includes(p) && isStreet(p) && touching(p, own) >= 0.5);
  const near = (p: Parcel) => own.some((o) => gap(o, p, AROUND) <= AROUND);
  const rows = parcels.flatMap((parcel): PlotRow[] => {
    const relation = parcel.role ?? (near(parcel) ? ('around' as const) : null);
    return relation
      ? [{ parcel, relation, effect: parcel.effect ?? autoEffect(m, parcel, own, streets) }]
      : [];
  });
  rows.sort(
    (a, b) =>
      ORDER.indexOf(a.relation) - ORDER.indexOf(b.relation) ||
      a.parcel.number.localeCompare(b.parcel.number, 'cs', { numeric: true }),
  );
  last = { key, rows };
  return rows;
}

/** Bod uvnitř parcely (S-JTSK): místo čísla v katastru, jinak spočítaný. */
export function parcelPoint(p: Parcel): JtskPoint | null {
  const at = p.labelAt ? null : innerPoint(p.rings.map((r) => r.map(([x, y]) => ({ x, y }))));
  return p.labelAt ?? (at && [at.x, at.y]);
}

/** „ostatní plocha, zeleň“ */
export const landText = (p: Parcel): string =>
  [landKindName(p.landKind), landUseName(p.landUse)].filter(Boolean).join(', ');

/** Název katastrálního území parcely; neznámé = kód. */
export const cadastreName = (m: Model, code: number): string =>
  m.site?.areas?.find((a) => a.code === code)?.name ?? String(code);
