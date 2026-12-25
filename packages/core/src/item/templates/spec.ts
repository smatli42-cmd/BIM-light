// Popis šablony předmětu (návrh volného nábytku 4.1): parametry s rozsahem a výchozí hodnotou (pro UI i AI,
// základ 15), role materiálů, IFC a funkce „parametry → tvar“. Pomocné tvary značek v mm skutečné velikosti.
import type { ApplianceSpec } from '../../appliance/types.ts';
import type { ItemFunction } from '../functions.ts';
import type { ItemMountKind, TemplateTakes } from '../../item-template/custom-types.ts';
import type { PartMount, TakeSide } from '../../item-template/furniture-part.ts';
import type { SeatingKind, SeatingSpec } from '../seating/types.ts';
import type {
  ItemBox,
  ItemIfcClass,
  SymbolLine,
  SymbolLineRole,
  ItemParams,
  ItemParamValue,
  ItemShape,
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
  readonly unit?: 'mm' | 'ks' | '°' | 'ano/ne';
}

/** Vlastní šablona jako díl nábytku (STAV-tvary-3d D): k čemu slouží a jak se přizpůsobí. */
export interface FurniturePartSpec {
  readonly mount: PartMount;
  readonly takes: TemplateTakes;
  /** Míry dílu pro daný prostor (převzaté podle nábytku, ostatní beze změny). */
  fit(p: ItemParams, want: Partial<Record<TakeSide, number>>): ItemParams;
}

/** Čalouněný panel: šablona, která drží zády (y = 0) na jakékoli ploše, a míry, které převezme z místa. */
export type PanelSpec = Omit<FurniturePartSpec, 'mount'> & {
  /** Řada a mřížka je jeden kus: parametry cols, rows, gap a joined (item/panel-grid.ts). */
  readonly grid?: true;
};

export interface ItemTemplate {
  /** Klíč vestavěné šablony (ItemTemplateId), nebo id vlastní šablony projektu (PS2). */
  readonly id: string;
  readonly name: string;
  /** Předpona označení typu (Ž → Ž1). */
  readonly markPrefix: string;
  readonly ifcPredefined: string;
  /** Upřesnění IFC třídy funkce (radiátor IfcSpaceHeater); chybí = výchozí třída funkce (item/functions.ts). */
  readonly ifcClass?: ItemIfcClass;
  readonly params: readonly ParamSpec[];
  /** Role materiálu; `material` = klíč knihovny materiálů pro nový typ (bez = bez materiálu, barva role). */
  readonly roles: readonly { readonly key: string; readonly label: string; readonly material?: string }[];
  /** Česká chyba vzájemně nesouhlasících parametrů; null = v pořádku. */
  /** Funkce nového typu (J4); chybí = nábytek. */
  readonly function?: ItemFunction;
  /** El. přístroj: klíč elektro knihovny výchozího elektro typu nového typu (J4, Rozhodl Code 5). */
  readonly electroKey?: string;
  /** Výchozí údaje spotřebiče nového typu (druh `appliance`). */
  readonly appliance?: ApplianceSpec;
  /** Kus visí pod spodním lícem plochy, na které by stál (zásuvka a žlab pod deskou stolu, J3). */
  readonly under?: boolean;
  /** Úchytka čela (J5): kus se nevkládá, drží ho pravidlo pole čel skříně (cabinet.setSpace › handle). */
  readonly front?: boolean;
  /** Vlastní díl nábytku (úchytka, podnož, podpěra): kus se nevkládá, typ vybírá nábytek. */
  readonly part?: FurniturePartSpec;
  /** Kus se vkládá jako samostatný panel na libovolnou plochu, stěnu nebo mezi skříně (STAV-nabytek-atyp / panel). */
  readonly panel?: PanelSpec;
  /** Výchozí výška spodku nového kusu nad podlahou (digestoř); chybí = 0. */
  readonly elevation?: number;
  /** Povolená uložení kusu, první výchozí (J6); chybí = vestavěná šablona, uložení jako dosud. */
  readonly mounts?: readonly ItemMountKind[];
  /** Osazení do desky nábytku (základ 19): povinné, když předmět v ploše pod sebou dělá výřez. */
  readonly seating?: SeatingSpec;
  /** Vlastní šablona projektu (PS2): id šablony v `model.itemTemplates`. */
  readonly custom?: boolean;
  /** Úprava zadaných hodnot před kontrolou (ano/ne → 1/0, krok míry); chybí = beze změny. */
  normalize?(p: ItemParams): ItemParams;
  check(p: ItemParams): string | null;
  build(p: ItemParams): ItemShape;
  /** Jiná tělesa pro osazení (dutá vana dřezu pod deskou); null = tvar z `build`. */
  buildSeated?(p: ItemParams, kind: SeatingKind): ItemShape | null;
}

const UNIT_TEXT = { mm: ' mm', ks: ' ks', '°': '°', 'ano/ne': '' } as const;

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
        return `${t.name}: ${s.label} ${v} mimo rozsah ${s.min} – ${s.max}${UNIT_TEXT[s.unit ?? 'mm']}`;
    }
    if (s.options && !s.options.includes(String(v)))
      return `${t.name}: ${s.label} – povolené hodnoty ${s.options.join(', ')}`;
  }
  return t.check(fullParams(t, p));
}
