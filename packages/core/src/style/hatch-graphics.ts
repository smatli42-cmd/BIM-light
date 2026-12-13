// Šrafy ve funkci grafiky (etapa H1c, základy 11, 34): šrafy řezu a povrchové šrafy jde skrýt nebo zešednout
// vrstvou stromu (Šrafy › Šrafy řezu / Povrchové šrafy) a vypnout v Nastavení zobrazení (položky hatch.cut,
// hatch.surface). Generátory dál jen čtou `effect.hatch` a `g.item('…surfacePattern')`; „proč“ řekne, co šrafu
// skrylo. Skrytá šrafa řezu nechá výplň řezu (Revit: Cut Pattern skrytý, výplň je jiná vlastnost).
import { NO_HATCH } from '../hatch/registry.ts';
import { mixColor } from '../material/colors.ts';
import type { HatchLayerMode } from '../view/hatch-layers.ts';
import type { ItemState } from './items/resolve.ts';
import type { Reason } from './reason.ts';
import type { HalftoneLook } from './types.ts';

/** Barva prolnutá s bílou o `blend` %. */
export const blendColor = (color: string, blend: number): string =>
  mixColor(color, 255, Math.min(100, Math.max(0, blend)) / 100);

/**
 * Šrafa řezu po všech patrech: položka hatch.cut skrytá nebo vrstva Šrafy řezu skrytá → jen výplň (šrafa
 * „bez šrafy“); vrstva šedá nebo šedý prvek → čáry šrafy prolnuté s bílou (`hatchBlend`).
 */
export function applyCutHatch(
  values: Record<string, unknown>,
  reasons: Record<string, Reason>,
  item: ItemState,
  layer: HatchLayerMode | null,
  look: HalftoneLook,
  elementGrey: boolean,
): void {
  if (values.hatch === 'none' || values.visible === false) return;
  const hide: Reason | null = !item.visible ? item.why.visible : layer?.mode === 'hidden' ? layer.why : null;
  if (hide) {
    const own = typeof values.hatch === 'object' && values.hatch ? values.hatch : null;
    values.hatch = { ...(own ?? { pen: values.layerPen, lineColor: null }), hatchId: NO_HATCH };
    reasons.hatch = hide;
    return;
  }
  if (layer?.mode === 'halftone') reasons.hatch = layer.why;
  if (elementGrey || layer?.mode === 'halftone') values.hatchBlend = look.blend;
}

/**
 * Povrchová šrafa po druzích (stěna, deska, střecha): skryje ji i hlavní položka hatch.surface a vrstva
 * Povrchové šrafy; šedá vrstva nebo šedý prvek prolne barvu.
 */
export function surfaceItemState(
  st: ItemState,
  master: ItemState,
  layer: HatchLayerMode | null,
  look: HalftoneLook,
  elementGrey: boolean,
): ItemState {
  if (!st.visible) return st;
  const hide: Reason | null = !master.visible
    ? master.why.visible
    : layer?.mode === 'hidden'
      ? layer.why
      : null;
  if (hide) return { ...st, visible: false, why: { ...st.why, visible: hide } };
  const grey = layer?.mode === 'halftone';
  if (!grey && !elementGrey) return st;
  return {
    ...st,
    // Šedý prvek už barvu čáry prolnul (patro šedé); povrch si bere barvu sám, proto i `blend`.
    color: grey ? blendColor(st.color, look.blend) : st.color,
    blend: look.blend,
    why: grey && layer ? { ...st.why, color: layer.why } : st.why,
  };
}
