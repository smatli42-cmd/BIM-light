// Uvedení zdroje (navrh-situace 6.7): skládá se samo z podkladů, které jsou v pohledu vidět, a nejde smazat ani skrýt.
import type { Model } from '../model/types.ts';
import type { Parcel, SiteImage } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { imageOfBackdrop, viewBackdrops } from './backdrops.ts';

/** Roky stažení viditelných podkladů ČÚZK. */
function years(m: Model, view: View): string[] {
  const days = viewBackdrops(m, view)
    .filter((b) => b.visible)
    .flatMap((b): readonly (SiteImage | Parcel)[] => {
      const image = imageOfBackdrop(m, b.id);
      return image ? [image] : (m.site?.parcels ?? []);
    })
    .filter((x) => x.origin === 'cuzk')
    .map((x) => x.fetched?.slice(0, 4) ?? '');
  return [...new Set(days)].sort();
}

/** „Podklad: ČÚZK, 2026, CC BY 4.0, upraveno“; bez podkladů ČÚZK null. */
export function siteCredit(m: Model, view: View): string | null {
  const all = years(m, view);
  if (!all.length) return null;
  return ['Podklad: ČÚZK', ...all.filter(Boolean), 'CC BY 4.0', 'upraveno'].join(', ');
}
