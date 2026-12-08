// Grafika prvku mimo pohled: jen efekt a tovární hodnoty katalogu (bez stylu, pravidel a úprav). Pro kresbu,
// která pohled nemá (náhled typu, obrázek pro AI), a pro testy generátorů. V kresbě pohledu vždy
// `resolveGraphics` – ta zná styl, pravidla i přepisy.
import type { ElementGraphics } from '../graphics.ts';
import type { ResolvedEffect } from '../types.ts';
import { drawItem } from './catalog.ts';
import { lineMeaningDef } from './meanings.ts';
import { itemLine, itemSpec, itemState } from './resolve.ts';
import type { DrawItem, ItemDetail, LineMeaningKey } from './types.ts';

const WHY = { level: 1, levelName: 'katalog položek', source: 'tovární hodnota' } as const;

const factoryMeaning = (key: LineMeaningKey) => {
  const f = lineMeaningDef(key).factory;
  return { pen: { value: f.pen, why: WHY }, lineType: { value: f.lineType, why: WHY } };
};

export function plainGraphics(effect: ResolvedEffect, detail: ItemDetail = 'medium'): ElementGraphics {
  const why = Object.fromEntries(Object.keys(effect).map((k) => [k, WHY])) as never;
  return {
    effect,
    item: (key) =>
      itemLine(itemState(itemSpec(drawItem(key) as DrawItem, detail, [], factoryMeaning), effect, why)),
  };
}
