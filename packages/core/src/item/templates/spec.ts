// Popis šablony předmětu (návrh volného nábytku 4.1): parametry s rozsahem a výchozí hodnotou (pro UI i AI,
// základ 15), role materiálů, IFC a funkce „parametry → tvar“. Pomocné tvary značek v mm skutečné velikosti.
import type { ApplianceSpec } from '../../appliance/types.ts';
import type { CutoutSpec } from '../../cutout/types.ts';
import type {
  ItemBox,
  ItemIfcClass,
  ItemKind,
  SymbolLine,
  SymbolLineRole,
  ItemParams,
  ItemParamValue,
  ItemShape,
  ItemTemplateId,
} from '../types.ts';

export interface ParamSpec {
  readonly key: string;
  readonly label: string;
  readonly default: ItemParamValue;
  /** Číslo: rozsah (mm nebo kusy). */
  readonly min?: number;
  readonly max?: number;
  /** Volba: přípustné hodnoty. */
  readonly options?: readonly string[];
  readonly unit?: 'mm' | 'ks';
}

export interface ItemTemplate {
  readonly id: ItemTemplateId;
  readonly name: string;
  /** Předpona označení typu (Ž → Ž1). */
  readonly markPrefix: string;
  readonly ifcPredefined: string;
  /** Vlastní IFC třída; chybí = spotřebič IfcElectricAppliance, jinak IfcFurniture. */
  readonly ifcClass?: ItemIfcClass;
  readonly params: readonly ParamSpec[];
  /** Role materiálu; `material` = klíč knihovny materiálů pro nový typ (bez = bez materiálu, barva role). */
  readonly roles: readonly { readonly key: string; readonly label: string; readonly material?: string }[];
  /** Česká chyba vzájemně nesouhlasících parametrů; null = v pořádku. */
  /** Druh předmětu nového typu; chybí = nábytek. */
  readonly kind?: ItemKind;
  /** Výřez nového typu v desce, na které předmět leží (dřez, umyvadlo); chybí = žádný. */
  cutout?(p: ItemParams): CutoutSpec;
  /** Výchozí údaje spotřebiče nového typu (druh `appliance`). */
  readonly appliance?: ApplianceSpec;
  /** Výchozí výška spodku nového kusu nad podlahou (digestoř); chybí = 0. */
  readonly elevation?: number;
  check(p: ItemParams): string | null;
  build(p: ItemParams): ItemShape;
}

/** IFC třída kusů šablony. */
export const templateIfcClass = (t: ItemTemplate): ItemIfcClass =>
  t.ifcClass ?? (t.kind === 'appliance' ? 'IfcElectricAppliance' : 'IfcFurniture');

export const num = (p: ItemParams, k: string): number => Number(p[k] ?? 0);

/** Obdélník (x, y = levý dolní roh v souřadnicích značky). */
export const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  role: SymbolLineRole = 'inner',
): SymbolLine => ({
  points: [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ],
  closed: true,
  role,
});

export const seg = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  role: SymbolLineRole = 'inner',
): SymbolLine => ({
  points: [
    { x: x0, y: y0 },
    { x: x1, y: y1 },
  ],
  closed: false,
  role,
});

export const box = (
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  role: string,
): ItemBox => ({
  x,
  y,
  z,
  dx,
  dy,
  dz,
  role,
});

/** Úplné parametry: výchozí hodnoty šablony přepsané zadanými. */
export function fullParams(t: ItemTemplate, p: ItemParams = {}): ItemParams {
  return Object.fromEntries(t.params.map((s) => [s.key, p[s.key] ?? s.default]));
}

/** Kontrola parametrů: neznámé klíče, typ, rozsah, volby, pak vzájemná kontrola šablony. */
export function paramsProblem(t: ItemTemplate, p: ItemParams): string | null {
  for (const k of Object.keys(p))
    if (!t.params.some((s) => s.key === k)) return `${t.name}: neznámý parametr ${k}`;
  for (const s of t.params) {
    const v = p[s.key];
    if (v === undefined) continue;
    if (typeof v !== typeof s.default) return `${t.name}: ${s.label} – špatný druh hodnoty`;
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return `${t.name}: ${s.label} – není číslo`;
      if (s.unit === 'ks' && !Number.isInteger(v)) return `${t.name}: ${s.label} – celý počet kusů`;
      if ((s.min !== undefined && v < s.min) || (s.max !== undefined && v > s.max))
        return `${t.name}: ${s.label} ${v} mimo rozsah ${s.min} – ${s.max}${s.unit === 'ks' ? ' ks' : ' mm'}`;
    }
    if (s.options && !s.options.includes(String(v)))
      return `${t.name}: ${s.label} – povolené hodnoty ${s.options.join(', ')}`;
  }
  return t.check(fullParams(t, p));
}
