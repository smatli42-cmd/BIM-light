// Uvedení zdroje (navrh-situace 6.7): skládá se samo z podkladů, které jsou v pohledu vidět, a nejde smazat ani skrýt.
import type { Model } from '../model/types.ts';
import type { SiteOrigin } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { imageOfBackdrop, viewBackdrops } from './backdrops.ts';
import { ADDRESSES, CADASTRE, CONTOURS, isDrawn, STREETS } from './types.ts';

interface Sourced {
  readonly origin: SiteOrigin;
  readonly fetched?: string;
}

/** Data, ze kterých se podklad kreslí. */
function dataOf(m: Model, id: string): readonly Sourced[] {
  const s = m.site;
  if (!isDrawn(id)) return [imageOfBackdrop(m, id) ?? []].flat();
  if (id === CADASTRE) return s?.cadastre ? [s.cadastre] : [];
  if (id === CONTOURS) return s?.terrain?.sources ?? [];
  if (id === STREETS || id === ADDRESSES) return s?.names ? [s.names] : [];
  return s?.parcels ?? [];
}

/** „katastrální mapa, k. ú. Vinohrady“, když je v pohledu kresba nebo obrázek katastrální mapy. */
function cadastreName(m: Model, shown: readonly string[]): string[] {
  const on = shown.some((id) => id === CADASTRE || imageOfBackdrop(m, id)?.kind === 'cadastre');
  if (!on) return [];
  const names = (m.site?.areas ?? []).map((a) => a.name);
  return ['katastrální mapa', ...(names.length ? [`k. ú. ${names.join(', ')}`] : [])];
}

/** „Podklad: ČÚZK, 2026, CC BY 4.0, upraveno“; bez podkladů ČÚZK null. */
export function siteCredit(m: Model, view: View): string | null {
  const shown = viewBackdrops(m, view).flatMap((b) => (b.visible ? [b.id] : []));
  const own = shown.flatMap((id) => dataOf(m, id)).filter((x) => x.origin === 'cuzk');
  if (!own.length) return null;
  const years = [...new Set(own.flatMap((x) => x.fetched?.slice(0, 4) ?? []))].sort();
  const what = [...cadastreName(m, shown), 'ČÚZK', ...years, 'CC BY 4.0', 'upraveno'];
  return `Podklad: ${what.join(', ')}`;
}
