// Podmínky pravidel grafiky (základ 30): ptají se na vlastnosti prvku.
import type { Id } from '../ids/index.ts';
import { CATEGORIES, type Category } from '../model/categories.ts';
import type { Element, VariantRef } from '../model/types.ts';
import type { Model } from '../model/types.ts';
import { elementLayers } from '../model/layers.ts';
import type { LayerSubject } from './layer-tree.ts';
import type { GraphicEffect, Predicate } from './types.ts';

/** Vlastnosti prvku, na které se pravidlo smí ptát (rozšíří se s popisem parametrů, základ 15b). */
export const RULE_PROPERTIES = [
  'category',
  'discipline',
  'status',
  'variant',
  'typeId',
  'materialId',
  /** Kategorie (funkce) místnosti – id z `model.roomCategories`. */
  'roomCategory',
  /** Skupina legendy elektro – id z `model.electroGroups` (koncepce 3). */
  'electroGroup',
  /** Část prvku v kresbě: `cut` = proříznutá rovinou řezu (půdorys i řez), `view` = vše ostatní. */
  'part',
] as const;
export type RuleProperty = (typeof RULE_PROPERTIES)[number];

/** Hodnoty podmínky `part`. */
export const ELEMENT_PARTS = ['cut', 'view'] as const;
export type ElementPart = (typeof ELEMENT_PARTS)[number];

/** Fakta o prvku pro funkci grafiky (prvek i anotace). */
export interface ElementFacts {
  readonly id: Id;
  readonly category: Category;
  /** Druh z registru, když se o kategorii dělí víc druhů (kaslík); chybí = druh z `layer`. */
  readonly kind?: string;
  readonly discipline: string;
  readonly status: string;
  /** „main“ nebo „sada/varianta“. */
  readonly variant: string;
  readonly typeId: Id;
  readonly materialIds: readonly Id[];
  readonly graphicOverride?: GraphicEffect;
  /** Kategorie místnosti (jen místnosti). */
  readonly roomCategory?: Id;
  /** Skupina legendy (jen elektro prvky). */
  readonly electroGroup?: Id;
  /** Část prvku, kterou generátor právě kreslí; chybí = v pohledu (`cutGraphics` v graphics.ts). */
  readonly part?: ElementPart;
  /** Vlastnosti čáry hladiny (ED2b, skupina anotací 2D kresby), patro 1 mezi kategorií a vlastní grafikou. */
  readonly layerDefault?: GraphicEffect;
  /** Odkud jsou vlastnosti hladiny (pro „proč“: „hladina Osy“). */
  readonly layerDefaultSource?: string;
  /** Vlastní výchozí grafika prvku (barva kategorie místnosti), patro 1 nad grafikou kategorie. */
  readonly ownDefault?: GraphicEffect;
  /** Odkud je vlastní výchozí grafika (pro „proč“); chybí = kategorie místnosti. */
  readonly ownDefaultSource?: string;
  /** Grafika oblasti pohledu (vzdálená oblast řezu), patro 4 před úpravou pohledu podle kategorie. */
  readonly zoneEffect?: GraphicEffect;
  /** Předmět stromu vrstev (druh, účel řezu…) pro šedou z vrstvy; chybí = podle kategorie (H1b). */
  readonly layer?: LayerSubject;
  /** Skupina anotací (jen anotace) – i její stav Šedá zešedne anotaci. */
  readonly annotationLayerId?: Id;
}

export const variantKey = (v: VariantRef): string =>
  v.kind === 'main' ? 'main' : `${v.setId}/${v.variantId}`;

/** Fakta o BIM prvku. */
export function elementFacts(model: Model, el: Element): ElementFacts {
  const materialIds = [...new Set(elementLayers(model, el).map((l) => l.materialId))];
  const facts = {
    id: el.id,
    category: el.category,
    discipline: el.discipline,
    status: el.status,
    variant: variantKey(el.variant),
    typeId: el.typeId,
    materialIds,
    // Modelový prvek patří do stromu podle kategorie (ne do Anotací, ani když kategorie je Značky).
    layer: { category: el.category },
  };
  return el.graphicOverride ? { ...facts, graphicOverride: el.graphicOverride } : facts;
}

export const isKnownProperty = (p: string): p is RuleProperty =>
  (RULE_PROPERTIES as readonly string[]).includes(p);

/** Kategorie a druh prvku; druh se jménem jiné kategorie (otvor s oknem) by pravidlo rozšířil, proto se nebere. */
function categoriesOf(facts: ElementFacts): string[] {
  const kind = facts.kind ?? facts.layer?.kind;
  const own = kind !== undefined && !(CATEGORIES as readonly string[]).includes(kind);
  return own ? [facts.category, kind] : [facts.category];
}

function valuesOf(facts: ElementFacts, property: RuleProperty): (string | number)[] {
  if (property === 'materialId') return [...facts.materialIds];
  if (property === 'category') return categoriesOf(facts);
  if (property === 'part') return [facts.part ?? 'view'];
  return [facts[property] ?? ''];
}

/** Platí podmínka pro prvek? Neznámá vlastnost = neplatí. */
export function matches(pred: Predicate, facts: ElementFacts): boolean {
  if (!isKnownProperty(pred.property)) return false;
  const have = valuesOf(facts, pred.property);
  const want = Array.isArray(pred.value) ? pred.value : [pred.value];
  const hit = have.some((h) => want.includes(h as never));
  if (pred.op === 'neq') return !hit;
  return hit;
}
