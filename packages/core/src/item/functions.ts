// Funkce předmětu jako data (navrh-jednotny-predmet 3.3, J4; Rozhodl Code J4 1): jedna tabulka „funkce → IFC
// třída, výkaz, nejnižší podrobnost kresby, značka elektro“. Jediné mapování předmětu na IFC – typ smí třídu
// upřesnit (`ItemType.ifcClass`, radiátor IfcSpaceHeater), kus ji nenese (Rozhodl Code 8). Jako Revit:
// kategorie rodiny → IFC Export Class, přepis parametrem typu; Archicad: klasifikace → IFC Translator.
import type { ItemIfcClass, ItemType } from './types.ts';

/** Funkce předmětu (6 hodnot, návrh 3.3). */
export const ITEM_FUNCTIONS = [
  'furniture',
  'appliance',
  'electrical',
  'fixture',
  'hardware',
  'accessory',
] as const;
export type ItemFunction = (typeof ITEM_FUNCTIONS)[number];

/** Výkaz, do kterého kus funkce patří: nábytek, spotřebiče, kování atypu (+ legenda elektro), žádný. */
export type FunctionSchedule = 'furniture' | 'appliances' | 'fittings' | 'sanitary' | 'none';

export interface FunctionRule {
  readonly label: string;
  /** Výchozí IFC třída; null = neexportuje se (doplněk a štafáž). */
  readonly ifc: ItemIfcClass | null;
  readonly schedule: FunctionSchedule;
  /** Kus je i v legendě elektro (podle `electroTypeId` typu). */
  readonly electro: boolean;
  /** Nejnižší podrobnost, od které se model kreslí v půdorysu (kování jen od jemné, návrh 3.4). */
  readonly minDetail: 'coarse' | 'medium' | 'fine';
}

/** Tabulka funkcí (návrh 3.3). */
export const FUNCTION_RULES: Readonly<Record<ItemFunction, FunctionRule>> = {
  furniture: {
    label: 'nábytek',
    ifc: 'IfcFurniture',
    schedule: 'furniture',
    electro: false,
    minDetail: 'coarse',
  },
  appliance: {
    label: 'spotřebič',
    ifc: 'IfcElectricAppliance',
    schedule: 'appliances',
    electro: false,
    minDetail: 'coarse',
  },
  electrical: {
    label: 'el. přístroj',
    ifc: 'IfcOutlet',
    schedule: 'fittings',
    electro: true,
    minDetail: 'coarse',
  },
  fixture: {
    label: 'zařizovací předmět',
    ifc: 'IfcSanitaryTerminal',
    schedule: 'sanitary',
    electro: false,
    minDetail: 'coarse',
  },
  hardware: {
    label: 'kování',
    ifc: 'IfcDiscreteAccessory',
    schedule: 'fittings',
    electro: false,
    minDetail: 'coarse',
  },
  accessory: { label: 'doplněk a štafáž', ifc: null, schedule: 'none', electro: false, minDetail: 'coarse' },
};

/** Typ nebo šablona s funkcí a upřesněním IFC (šablona funkci mít nemusí = nábytek). */
type WithFunction = {
  readonly function?: ItemFunction | undefined;
  readonly ifcClass?: ItemIfcClass | undefined;
};

/** Funkce typu (šablona bez funkce = nábytek). */
export const typeFunction = (t: WithFunction | undefined): ItemFunction => t?.function ?? 'furniture';

/** IFC třída typu: upřesnění typu, jinak výchozí třída funkce; null = neexportuje se. */
export const typeIfcClass = (t: WithFunction | undefined): ItemIfcClass | null =>
  t?.ifcClass ?? FUNCTION_RULES[typeFunction(t)].ifc;

/** Kus patří do výpisu kování atypu (kování a el. přístroje na jeho dílcích). */
export const isFitting = (t: WithFunction | undefined): boolean =>
  !!t && FUNCTION_RULES[typeFunction(t)].schedule === 'fittings';

/**
 * Elektro typ kusu (J4): jen u funkce se značkou elektro a jen typ, který v projektu je; jinak null (kus je
 * jen ve výpisu kování, info box hlásí „bez elektro typu“).
 */
export function typeElectroTypeId(
  t: (WithFunction & { readonly electroTypeId?: string | undefined }) | undefined,
  electroTypes: Readonly<Record<string, unknown>>,
): string | null {
  if (!t?.electroTypeId || !FUNCTION_RULES[typeFunction(t)].electro) return null;
  return electroTypes[t.electroTypeId] ? t.electroTypeId : null;
}

/** Funkce a upřesnění IFC nového typu ze šablony (vestavěné i vlastní). */
export const typeFunctionFields = (t: {
  readonly function?: ItemFunction;
  readonly ifcClass?: ItemIfcClass;
}): Pick<ItemType, 'function' | 'ifcClass'> => ({
  function: t.function ?? 'furniture',
  ...(t.ifcClass && { ifcClass: t.ifcClass }),
});
