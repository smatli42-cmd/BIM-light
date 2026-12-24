// Přepínače podkladů na výkrese podle předvolby (navrh-situace 6.7, maketa C.1 až C.3): jeden přepínač zapíná dohromady
// všechno, co k němu patří.
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { imageOfBackdrop, planOf, viewBackdrops } from './backdrops.ts';
import { sitePreset, slotOf } from './presets.ts';
import { BOUNDARIES, CADASTRE, isDrawn, type Backdrop } from './types.ts';

export interface SiteSwitch {
  readonly label: string;
  /** Podklady pohledu, které přepínač ovládá; prázdné = v projektu zatím nejsou. */
  readonly ids: readonly string[];
  readonly on: boolean;
}

/** Přepínače pohledu s předvolbou výkresu; bez předvolby prázdné. */
export function siteSwitches(m: Model, view: Pick<View, 'sitePlan'>): SiteSwitch[] {
  const list = viewBackdrops(m, view);
  const slot = (b: Backdrop) => (isDrawn(b.id) ? b.id : slotOf(imageOfBackdrop(m, b.id)));
  return (sitePreset(planOf(view).preset)?.switches ?? []).map(({ label, of }) => {
    // Území bez digitální mapy: kresbu katastru zastupuje její obrázek, čísla jsou v něm.
    const picture =
      of.includes(CADASTRE) && !m.site?.cadastre && list.some((b) => slot(b) === 'cadastreImage');
    const slots: readonly string[] = picture ? ['cadastreImage', BOUNDARIES] : of;
    const own = list.filter((b) => slots.includes(slot(b)));
    return { label, ids: own.map((b) => b.id), on: own.length > 0 && own.every((b) => b.visible) };
  });
}
