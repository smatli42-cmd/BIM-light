// Inženýrské sítě z digitální technické mapy (navrh-situace kap. 4): názvy druhů a co se musí říct, kdykoli je v pohledu
// síť vidět. Obrázek sítí je jen orientační, do odstupů, kót ani kontrol se nepočítá.
import type { Model } from '../model/types.ts';
import type { NetworkLayer, SiteImage } from '../terrain/types.ts';
import type { View } from '../view/types.ts';
import { viewBackdrops } from './backdrops.ts';

export const NETWORK_NAMES: Readonly<Record<NetworkLayer, string>> = {
  power: 'Elektřina',
  telecom: 'Sdělovací a rádiové spoje',
  water: 'Vodovod',
  sewer: 'Kanalizace',
  gas: 'Plyn',
  heat: 'Teplo',
};

/** Co obrázek sítí není. Na obrazovce stojí v okně, na výkrese u uvedení zdroje; skrýt nejde. */
export const NETWORK_WARNING = {
  title: 'Sítě jsou orientační.',
  text: 'Nenahrazují vyjádření správců ani vytyčení v terénu.',
} as const;

/** Obrázky, které pohled právě ukazuje. */
export const shownImages = (m: Model, view: Pick<View, 'sitePlan'>): readonly SiteImage[] =>
  viewBackdrops(m, view).flatMap(
    (b) => (b.visible && m.site?.images.find((i) => i.id === b.id && i.data)) || [],
  );

/** Věta na výkres se sítěmi; pohled bez viditelných sítí null. */
export const networkWarning = (m: Model, view: Pick<View, 'sitePlan'>): string | null =>
  shownImages(m, view).some((i) => i.kind === 'network')
    ? `${NETWORK_WARNING.title} ${NETWORK_WARNING.text}`
    : null;
