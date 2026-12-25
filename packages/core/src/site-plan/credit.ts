// Uvedení zdroje (navrh-situace 6.7): skládá se samo z podkladů, které jsou v pohledu vidět, a nejde smazat ani skrýt.
import type { Model } from '../model/types.ts';
import type { SiteImage, SiteOrigin } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { imageOfBackdrop, viewBackdrops } from './backdrops.ts';
import { networkWarning, shownImages } from './networks.ts';
import { ADDRESSES, CADASTRE, CONTOURS, isDrawn, STREETS, UTILITIES, ZONES } from './types.ts';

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
  if (id === UTILITIES || id === ZONES) return [];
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

const yearsOf = (list: readonly Sourced[]) =>
  [...new Set(list.flatMap((x) => x.fetched?.slice(0, 4) ?? []))].sort();
const technical = (i: SiteImage | undefined) => i?.kind === 'network' || i?.kind === 'survey';

/** „sítě a polohopis: digitální technická mapa, ČÚZK – on-line, 2026“; licenci služba neuvádí. */
function technicalCredit(m: Model, view: View): string | null {
  const own = shownImages(m, view).filter((i) => technical(i) && i.origin === 'cuzk');
  if (!own.length) return null;
  const has = (kind: SiteImage['kind']) => own.some((i) => i.kind === kind);
  const what = [...(has('network') ? ['sítě'] : []), ...(has('survey') ? ['polohopis'] : [])].join(' a ');
  return [`${what}: digitální technická mapa`, 'ČÚZK – on-line', ...yearsOf(own)].join(', ');
}

/** „Podklad: ČÚZK, 2026, CC BY 4.0, upraveno“; bez podkladů ČÚZK null. */
export function siteCredit(m: Model, view: View): string | null {
  const shown = viewBackdrops(m, view).flatMap((b) => (b.visible ? [b.id] : []));
  const own = shown
    .filter((id) => !technical(imageOfBackdrop(m, id)))
    .flatMap((id) => dataOf(m, id))
    .filter((x) => x.origin === 'cuzk');
  const what = own.length && [...cadastreName(m, shown), 'ČÚZK', ...yearsOf(own), 'CC BY 4.0', 'upraveno'];
  const parts = [what ? what.join(', ') : null, technicalCredit(m, view)].filter((x) => !!x);
  return parts.length ? `Podklad: ${parts.join('; ')}` : null;
}

/** Text, který jde s mapou na výkres po řádcích a nejde skrýt: zdroj a upozornění na orientační sítě. */
export const siteNotes = (m: Model, view: View): string[] =>
  [siteCredit(m, view), networkWarning(m, view)].filter((x) => !!x) as string[];
