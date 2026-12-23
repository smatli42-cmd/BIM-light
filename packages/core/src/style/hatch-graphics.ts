// Šrafy ve funkci grafiky (etapa H1c, základy 11, 34): šrafy řezu a povrchové šrafy jde skrýt nebo zešednout
// vrstvou stromu (Šrafy › Šrafy řezu / Povrchové šrafy) a vypnout v Nastavení zobrazení (položky hatch.cut,
// hatch.surface). Generátory dál jen čtou `effect.hatch` a `g.item('…surfacePattern')`; „proč“ řekne, co šrafu
// skrylo. Skrytá šrafa řezu nechá výplň řezu (Revit: Cut Pattern skrytý, výplň je jiná vlastnost).
import { NO_HATCH } from '../hatch/registry.ts';
import { mixColor } from '../material/colors.ts';
import type { HatchLayerMode } from '../view/hatch-layers.ts';
import type { ItemState } from './items/resolve.ts';
import type { Reason } from './reason.ts';
import type { HalftoneLook, ResolvedEffect } from './types.ts';

/** Barva prolnutá s bílou o `blend` %. */
export const blendColor = (color: string, blend: number): string =>
  mixColor(color, 255, Math.min(100, Math.max(0, blend)) / 100);

const CUT_HATCH_KINDS = ['wall', 'slab', 'roof', 'stair', 'railing'] as const;
type CutHatchKind = (typeof CUT_HATCH_KINDS)[number];

/** Položka výplně a šrafy řezu druhu (NZ4 layered/items.ts, NZ5 stair/solid-items.ts); ostatní druhy ji nemají. */
export function cutHatchItem(category: string): `${CutHatchKind}.hatch` | null {
  const kind = CUT_HATCH_KINDS.find((k) => k === category);
  return kind ? `${kind}.hatch` : null;
}

/**
 * Šrafa výslovně zapnutá položkou druhu (NZ4: „šrafy ve Studii“) přebije „bez šrafy“ ze stejného nebo nižšího
 * patra (grafika kategorie ve Studii) – položka s vlastní hodnotou má přednost (Rozhodl Code 4 návrhu). Vyšší
 * patro (pravidlo „stavba šedě bez šraf“) platí dál.
 */
export function applyOwnHatch<K extends string>(
  values: Record<string, unknown>,
  reasons: Record<string, Reason>,
  key: K | null,
  item: (key: K) => ItemState,
): void {
  if (!key || values.hatch !== 'none' || values.visible === false) return;
  const it = item(key);
  const why = it.why.visible;
  if (!it.visible || why.level < 2 || why.level < (reasons.hatch?.level ?? 1)) return;
  values.hatch = 'material';
  reasons.hatch = why;
}

/**
 * Šrafa řezu po všech patrech: položka hatch.cut skrytá nebo vrstva Šrafy řezu skrytá → jen výplň (šrafa
 * „bez šrafy“); vrstva šedá → čáry šrafy prolnuté s bílou (`hatchBlend`). Šedý prvek (H1b) šrafy nemění –
 * jeho vzhled šedé si šrafy řídí sám (Elektro a Nábytek bez šraf), kresba sad zůstává stejná.
 */
export function applyCutHatch(
  values: Record<string, unknown>,
  reasons: Record<string, Reason>,
  cutItem: () => ItemState,
  cutLayer: () => HatchLayerMode | null,
  look: HalftoneLook,
): void {
  // Prvek bez šrafy řezu (anotace, Studie) nic nepočítá – funkce grafiky běží pro každý prvek.
  if (values.hatch === 'none' || values.visible === false) return;
  const item = cutItem();
  const layer = cutLayer();
  const hide: Reason | null = !item.visible ? item.why.visible : layer?.mode === 'hidden' ? layer.why : null;
  if (hide) {
    const own = typeof values.hatch === 'object' && values.hatch ? values.hatch : null;
    values.hatch = { ...(own ?? { pen: values.layerPen, lineColor: null }), hatchId: NO_HATCH };
    reasons.hatch = hide;
    return;
  }
  if (layer?.mode === 'halftone') reasons.hatch = layer.why;
  if (layer?.mode === 'halftone') values.hatchBlend = look.blend;
}

/**
 * Povrchová šrafa po druzích (stěna, deska, střecha): skryje ji i hlavní položka hatch.surface a vrstva
 * Povrchové šrafy; šedá vrstva prolne barvu.
 */
export function surfaceItemState(
  st: ItemState,
  master: ItemState,
  layer: HatchLayerMode | null,
  look: HalftoneLook,
): ItemState {
  if (!st.visible) return st;
  const hide: Reason | null = !master.visible
    ? master.why.visible
    : layer?.mode === 'hidden'
      ? layer.why
      : null;
  if (hide) return { ...st, visible: false, why: { ...st.why, visible: hide } };
  if (layer?.mode !== 'halftone') return st;
  // Povrch si bere barvu sám, proto i `blend` (surfacePatternOf ji prolne).
  return {
    ...st,
    color: blendColor(st.color, look.blend),
    blend: look.blend,
    why: { ...st.why, color: layer.why },
  };
}

/**
 * Spárořez úprav povrchů (položka hatch.finish, vrstva Úpravy povrchů): null = skrytý; šedá vrstva prolne
 * barvu spáry s bílou.
 */
export function finishJoint(e: ResolvedEffect, item: ItemState): ResolvedEffect | null {
  if (!item.visible) return null;
  if (item.blend === undefined) return e;
  return { ...e, lineColor: blendColor(e.lineColor ?? '#000000', item.blend) };
}
