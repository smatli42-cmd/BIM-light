// Výpočet hodnot položky kresby (návrh nastavení zobrazení 2.3): stejných šest pater jako grafika prvku.
// 1. začne se u významu čáry (pero a typ z tabulky významů, nebo z grafiky prvku), 2. projdou se hodnoty
// položky od patra 1 po patro 6 (vyšší vyhrává), 3. položka je vidět, když je vidět prvek i položka.
// Ke každé vlastnosti se vrací „proč“ (patro a zdroj).
import type { LineType } from '../../line-type/library.ts';
import type { PaperSizes } from '../paper-sizes.ts';
import type { Level, Reason } from '../reason.ts';
import type { EffectKey, ResolvedEffect } from '../types.ts';
import { lineMeaningDef, type ResolvedMeaning } from './meanings.ts';
import type {
  DrawItem,
  ItemDetail,
  ItemLine,
  ItemValue,
  ItemValues,
  LineMeaningKey,
  OptionValue,
  PenRef,
} from './types.ts';

/** Jedno patro hodnot položek (styl, pravidlo, pohled, přepis prvku). */
export interface ItemLayer {
  readonly level: Level;
  readonly levelName: string;
  readonly source: string;
  readonly items: ItemValues | undefined;
}

export interface ItemPart<T> {
  readonly value: T;
  readonly why: Reason;
}

/** Hodnoty položky bez prvku: pero a typ čáry mohou ještě odkazovat na grafiku prvku. */
export interface ItemSpec {
  readonly key: string;
  readonly visible: ItemPart<boolean>;
  readonly line: ItemPart<LineMeaningKey>;
  readonly pen: ItemPart<number | PenRef>;
  /** Pero je z významu, který pero pohledu prvku z vyššího patra přebije (`LineMeaningDef.ownPen`). */
  readonly ownPen?: true;
  readonly lineType: ItemPart<LineType | 'element'>;
  /** null = barva čáry prvku. */
  readonly color: ItemPart<string | null>;
  readonly options: Readonly<Record<string, ItemPart<OptionValue>>>;
  /** Pero / barva nastavené výslovně nad továrními hodnotami (`ItemLine.set`). */
  readonly set: { readonly pen: boolean; readonly color: boolean };
  /** Barvu dává něco jiného než prvek (`DrawItem.colorFrom`). */
  readonly colorFrom?: string;
}

/** Hodnoty položky u konkrétního prvku v pohledu a důvod každé vlastnosti. */
export interface ItemState {
  readonly key: string;
  readonly visible: boolean;
  readonly line: LineMeaningKey;
  readonly pen: number;
  readonly lineType: LineType;
  readonly color: string;
  readonly options: Readonly<Record<string, OptionValue>>;
  /** Šedá šraf (H1c): % prolnutí s bílou pro barvu, kterou generátor bere odjinud (povrch). */
  readonly blend?: number;
  readonly set: ItemSpec['set'];
  readonly why: {
    readonly visible: Reason;
    readonly pen: Reason;
    readonly lineType: Reason;
    readonly color: Reason;
    readonly options: Readonly<Record<string, Reason>>;
  };
}

export const DETAIL_NAMES: Readonly<Record<ItemDetail, string>> = {
  coarse: 'hrubá',
  medium: 'střední',
  fine: 'jemná',
};

const PEN_REF_NAMES: Readonly<Record<PenRef, string>> = {
  cut: 'pero řezu prvku',
  projection: 'pero pohledu prvku',
  layer: 'pero vrstev prvku',
};
export const penRefName = (r: PenRef): string => PEN_REF_NAMES[r];

type Field = 'visible' | 'line' | 'pen' | 'lineType' | 'color';

/** Poslední patro, které vlastnost položky nastavuje (vyšší vyhrává). */
function pick<K extends Field>(
  def: DrawItem,
  layers: readonly ItemLayer[],
  field: K,
): ItemPart<NonNullable<ItemValue[K]>> | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i] as ItemLayer;
    const v = layer.items?.[def.key]?.[field];
    if (v === undefined) continue;
    const source = `${layer.source} · položka ${def.label}`;
    const why = { level: layer.level, levelName: layer.levelName, source };
    return { value: v as NonNullable<ItemValue[K]>, why };
  }
  return null;
}

/** Patro 1: výchozí velikosti voleb z velikostí na papíře projektu (základ 29). */
function paperLayer(def: DrawItem, paper: PaperSizes | undefined): ItemLayer[] {
  const options = Object.entries(def.options ?? {}).flatMap(([name, o]): [string, number][] => {
    const size = o.paper?.sizes.map((k) => paper?.[k]).find((v) => v !== undefined);
    return size === undefined ? [] : [[name, size * (o.paper?.times ?? 1)]];
  });
  if (!options.length) return [];
  const items = { [def.key]: { options: Object.fromEntries(options) } };
  return [{ level: 1, levelName: 'velikosti na papíře', source: 'velikosti na papíře projektu', items }];
}

function optionParts(def: DrawItem, layers: readonly ItemLayer[]): Record<string, ItemPart<OptionValue>> {
  const out: Record<string, ItemPart<OptionValue>> = {};
  for (const layer of layers)
    for (const [name, value] of Object.entries(layer.items?.[def.key]?.options ?? {})) {
      if (!def.options?.[name]) continue;
      const source = `${layer.source} · položka ${def.label}`;
      out[name] = { value, why: { level: layer.level, levelName: layer.levelName, source } };
    }
  return out;
}

/**
 * Hodnoty položky ze seznamu pater (od nejnižšího). Patro 1 = tovární hodnota katalogu pro podrobnost;
 * pero a typ čáry, které žádné patro nenastaví, se berou z významu čáry (`meaning`), velikosti textů a značek
 * z velikostí na papíře projektu (`paper`).
 */
export function itemSpec(
  def: DrawItem,
  detail: ItemDetail,
  layers: readonly ItemLayer[],
  meaning: (key: LineMeaningKey) => ResolvedMeaning,
  paper?: PaperSizes,
): ItemSpec {
  const factory: ItemLayer = {
    level: 1,
    levelName: 'katalog položek',
    source: `výchozí pro podrobnost ${DETAIL_NAMES[detail]}`,
    items: { [def.key]: { line: def.line ?? 'projection', visible: true, ...def.defaults[detail] } },
  };
  const all = [factory, ...layers];
  const line = pick(def, all, 'line') as ItemPart<LineMeaningKey>;
  const m = meaning(line.value);
  const pen = pick(def, all, 'pen');
  const color = pick(def, all, 'color');
  return {
    key: def.key,
    visible: pick(def, all, 'visible') as ItemPart<boolean>,
    line,
    pen: pen ?? m.pen,
    ...(!pen && lineMeaningDef(line.value).ownPen ? { ownPen: true as const } : {}),
    lineType: pick(def, all, 'lineType') ?? m.lineType,
    color: color ?? { value: null, why: elementColor(factory, def.colorFrom) },
    options: optionParts(def, [factory, ...paperLayer(def, paper), ...layers]),
    set: { pen: (pen?.why.level ?? 1) > 1, color: (color?.why.level ?? 1) > 1 },
    ...(def.colorFrom ? { colorFrom: def.colorFrom } : {}),
  };
}

const elementColor = (layer: ItemLayer, from = 'barva čáry prvku'): Reason => ({
  level: layer.level,
  levelName: layer.levelName,
  source: from,
});

type EffectWhy = Readonly<Record<EffectKey, Reason>>;
const PEN_KEYS = { cut: 'cutPen', projection: 'projectionPen', layer: 'layerPen' } as const;

/** Dosadí do hodnot položky grafiku prvku (odkazy na pera, typ čáry a barvu prvku, viditelnost prvku). */
export function itemState(spec: ItemSpec, effect: ResolvedEffect, why: EffectWhy): ItemState {
  const via = (r: Reason, what: string): Reason => ({ ...r, source: `${r.source} · ${what}` });
  const stronger = spec.ownPen && why.projectionPen.level > spec.pen.why.level;
  const pen = stronger ? 'projection' : spec.pen.value;
  const lt = spec.lineType.value;
  const penKey = typeof pen === 'number' ? null : PEN_KEYS[pen];
  return {
    key: spec.key,
    visible: effect.visible && spec.visible.value,
    line: spec.line.value,
    pen: penKey ? effect[penKey] : (pen as number),
    lineType: lt === 'element' ? effect.lineType : lt,
    color: spec.color.value ?? effect.lineColor,
    options: Object.fromEntries(Object.entries(spec.options).map(([k, p]) => [k, p.value])),
    set: spec.set,
    why: {
      visible: effect.visible ? spec.visible.why : via(why.visible, 'prvek je skrytý'),
      pen: penKey ? via(why[penKey], penRefName(pen as PenRef)) : spec.pen.why,
      lineType: lt === 'element' ? via(why.lineType, 'typ čáry prvku') : spec.lineType.why,
      color:
        spec.color.value === null && !spec.colorFrom
          ? via(why.lineColor, 'barva čáry prvku')
          : spec.color.why,
      options: Object.fromEntries(Object.entries(spec.options).map(([k, p]) => [k, p.why])),
    },
  };
}

/** Hotová čára pro generátor; skrytá položka = null. */
export const itemLine = (s: ItemState): ItemLine | null =>
  s.visible
    ? {
        stroke: { pen: s.pen, color: s.color, lineType: s.lineType },
        options: s.options,
        ...(s.blend !== undefined ? { blend: s.blend } : {}),
        ...(s.set.pen || s.set.color ? { set: s.set } : {}),
      }
    : null;
