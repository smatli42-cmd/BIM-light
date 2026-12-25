// Místo, na které se seznam ochran ptá: řešené pozemky, bez nich stavba, bez stěn okolí počátku projektu.
import type { Model } from '../../model/types.ts';
import { houseShape } from '../../terrain/house-place.ts';
import { isPlaced, toJtsk } from '../../terrain/place.ts';
import type { JtskPoint } from '../../terrain/types.ts';
import { HOUSE_NUMBER } from '../house.ts';
import { cadastreName } from '../relation.ts';
import type { LimitPlace } from './types.ts';

type Ring = readonly JtskPoint[];

export interface AskedPlace extends LimitPlace {
  readonly rings: readonly Ring[];
}

export const NO_PLACE =
  'Projekt nemá polohu v mapě. Nejdřív označ řešený pozemek nebo polohu nastav (Vložit terén, Poloha projektu).';

const middle = (rings: readonly Ring[]): JtskPoint => {
  const mid = (k: 0 | 1) => {
    const v = rings.flatMap((r) => r.map((p) => p[k]));
    return Math.round((Math.min(...v) + Math.max(...v)) * 50) / 100;
  };
  return [mid(0), mid(1)];
};

/** Místo dotazu; projekt bez polohy a řešeného pozemku null. */
export function askedPlace(m: Model): AskedPlace | null {
  const own = (m.site?.parcels ?? []).filter((p) => p.role === 'subject' && p.rings[0]);
  if (own.length) {
    const rings = own.map((p) => p.rings[0] as Ring);
    const areas = [...new Set(own.map((p) => cadastreName(m, p.cadastre)))].join(', ');
    const label = `${own.length > 1 ? 'pozemky' : 'pozemek'} ${own.map((p) => p.number).join(', ')}, k. ú. ${areas}`;
    return { label, at: middle(rings), rings };
  }
  const g = m.project.georef;
  if (!isPlaced(g)) return null;
  const house = houseShape(m).box;
  const { x0, y0, x1, y1 } = house ?? { x0: -5000, y0: -5000, x1: 5000, y1: 5000 };
  const corners = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]; // prettier-ignore
  const rings = [corners.map((c) => toJtsk(g, c))];
  return { label: house ? `stavba ${HOUSE_NUMBER}` : 'okolí počátku projektu', at: middle(rings), rings };
}

/** Posun středu (m), do kterého je to pořád totéž místo. */
const SAME = 5;
export const samePlace = (a: LimitPlace, b: LimitPlace): boolean =>
  a.label === b.label && Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) <= SAME;
