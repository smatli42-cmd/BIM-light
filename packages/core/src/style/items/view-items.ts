// Hodnoty položek kresby pro styl a pro pohled (bez prvku): patro 1 katalog podle podrobnosti, patro 2 styl
// (`style.items`), patro 4 místní úprava pohledu (`view.local.items`). Z toho čte okno Nastavení zobrazení,
// dotaz display.items a rychlé volby panelu Vrstvy; kresba prvku jde přes `g.item()` (graphics.ts), kde se
// přidají pravidla a přepisy prvku.
import type { Category } from '../../model/categories.ts';
import type { GraphicView } from '../../view/types.ts';
import type { PaperSizes } from '../paper-sizes.ts';
import { LEVEL_NAMES } from '../reason.ts';
import type { DisplaySettings, Style } from '../types.ts';
import { drawItem } from './catalog.ts';
import { resolveMeaning, type ResolvedMeaning } from './meanings.ts';
import { itemSpec, type ItemLayer, type ItemSpec } from './resolve.ts';
import type { DrawItem, ItemDetail, ItemValues, LineMeaningKey } from './types.ts';

/** Co je pro všechny položky jednoho pohledu společné. */
export interface ItemContext {
  readonly detail: ItemDetail;
  /** Vlastní podrobnost druhu ve stylu (Style.categoryDetail, stěny hrubě v sadě Nábytek) = jeho předloha. */
  readonly kindDetail: Style['categoryDetail'];
  readonly meaning: (key: LineMeaningKey) => ResolvedMeaning;
  /** Velikosti na papíře projektu: výchozí velikosti textů a značek. */
  readonly paper: PaperSizes;
  /** Patro 2: hodnoty položek stylu. */
  readonly styleLayer: ItemLayer;
  /** Patro 4: místní úprava pohledu; u stylu bez pohledu prázdné. */
  readonly viewLayer: ItemLayer;
}

const layer = (level: 2 | 4, source: string, items: ItemValues | undefined): ItemLayer => ({
  level,
  levelName: LEVEL_NAMES[level],
  source,
  items,
});

function memoMeaning(display: DisplaySettings, style: Style | undefined) {
  const cache = new Map<LineMeaningKey, ResolvedMeaning>();
  return (key: LineMeaningKey): ResolvedMeaning => {
    let m = cache.get(key);
    if (!m) cache.set(key, (m = resolveMeaning(display, style, key)));
    return m;
  };
}

/** Kontext položek samotného stylu (sloupec stylu v okně). */
export function styleItemContext(display: DisplaySettings, style: Style): ItemContext {
  return {
    detail: style.detail,
    kindDetail: style.categoryDetail,
    meaning: memoMeaning(display, style),
    paper: display.paperSizes,
    styleLayer: layer(2, `styl ${style.name}`, style.items),
    viewLayer: layer(4, 'pohled', undefined),
  };
}

const cache = new WeakMap<DisplaySettings, WeakMap<object, Map<string, ItemContext>>>();

/** Kontext položek pohledu: styl pohledu + místní úpravy (podrobnost i hodnoty položek). Pamatuje se. */
export function itemContext(display: DisplaySettings, view: GraphicView): ItemContext {
  let byLocal = cache.get(display);
  if (!byLocal) cache.set(display, (byLocal = new WeakMap()));
  let byStyle = byLocal.get(view.local);
  if (!byStyle) byLocal.set(view.local, (byStyle = new Map()));
  const key = `${view.styleId}|${view.name}`;
  let ctx = byStyle.get(key);
  if (!ctx) {
    const style = display.styles[view.styleId];
    ctx = {
      detail: view.local.detail ?? style?.detail ?? 'medium',
      kindDetail: style?.categoryDetail,
      meaning: memoMeaning(display, style),
      paper: display.paperSizes,
      styleLayer: layer(2, `styl ${style?.name ?? '?'}`, style?.items),
      viewLayer: layer(4, `pohled ${view.name}`, view.local.items),
    };
    byStyle.set(key, ctx);
  }
  return ctx;
}

const known = (key: string): DrawItem => {
  const def = drawItem(key);
  if (!def) throw new Error(`Neznámá položka kresby ${key}`);
  return def;
};

/** Předloha továrních hodnot položky: vlastní podrobnost jejího druhu, jinak podrobnost pohledu. */
export const itemDetail = (ctx: ItemContext, def: DrawItem): ItemDetail =>
  ctx.kindDetail?.[def.kind as Category] ?? ctx.detail;

export const specIn = (ctx: ItemContext, def: DrawItem): ItemSpec =>
  itemSpec(def, itemDetail(ctx, def), [ctx.styleLayer, ctx.viewLayer], ctx.meaning, ctx.paper);

/** Účinné hodnoty položky ve stylu (bez pohledu). */
export const styleItemSpec = (display: DisplaySettings, style: Style, key: string): ItemSpec =>
  specIn(styleItemContext(display, style), known(key));

/** Účinné hodnoty položky v pohledu (styl + místní úprava). */
export const viewItemSpec = (display: DisplaySettings, view: GraphicView, key: string): ItemSpec =>
  specIn(itemContext(display, view), known(key));

/** Je položka kresby v pohledu vidět? Místní úprava pohledu > styl > tovární hodnota podle podrobnosti. */
export const itemVisibleInView = (display: DisplaySettings, view: GraphicView, key: string): boolean =>
  viewItemSpec(display, view, key).visible.value;
