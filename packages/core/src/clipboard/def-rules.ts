// Pravidla částí při přenosu definic mezi projekty (schránka i Převzít nastavení – jeden mechanismus): podle
// čeho se záznam páruje s cílem, která pole při přepsání patří cíli a kdy je obsah „stejný“. Výchozí pravidlo
// = párovat podle názvu, přepsat celý záznam.
import { itemContent } from '../atyp-library/project.ts';
import type { AtypLibraryItem } from '../atyp-library/types.ts';
import { isLibraryBlock, type Block2D } from '../block/types.ts';
import type { Id } from '../ids/index.ts';
import type { RecordPart } from '../integrity/names.ts';
import { labelTypesOf } from '../label/registry.ts';
import type { Model } from '../model/types.ts';
import { sameContent } from './remap.ts';

export type Def = { readonly id: Id; readonly name?: unknown; readonly source?: unknown } & Record<
  string,
  unknown
>;

type Fields = Readonly<Record<string, unknown>>;
const without = (rec: Fields, keys: readonly string[]): Record<string, unknown> =>
  Object.fromEntries(Object.entries(rec).filter(([k]) => !keys.includes(k)));
const only = (rec: Fields, keys: readonly string[]): Record<string, unknown> =>
  Object.fromEntries(Object.entries(rec).filter(([k]) => keys.includes(k)));

export interface SlotRule {
  /** V čem musí být název jedinečný (pohled: podlaží, vrstva: druh); výchozí celá část. */
  readonly scope?: (rec: Def) => string;
  /** V čem se počítá pořadí nových položek (kategorie značek: oddíl); výchozí celá část. */
  readonly orderIn?: (rec: Def) => string;
  /** Záznamy cíle, se kterými se páruje (pohledy: jen uložené). */
  readonly candidate?: (rec: Def) => boolean;
  /** Pole, která při přepsání zůstávají z cíle (pořadí stylu, vazby pohledu na prvky projektu). */
  readonly keep?: readonly string[] | ((rec: Def) => readonly string[]);
  /** Vlastní sloučení při přepsání (kombinace vrstev: stavy vrstev, které zdroj nezná, zůstanou). */
  readonly merge?: (incoming: Def, target: Def) => Def;
  /** Nezdvojuje se ani v režimu „ponechat obě“ (vrstva: jedna kategorie prvků = jedna vrstva). */
  readonly single?: boolean;
  /** Obsah k porovnání, když se liší od záznamu (položka Moje atypy: bez verze, data uložení a tvaru textu). */
  readonly compare?: (rec: Def) => Record<string, unknown>;
}

/** Vazby pohledu na prvky projektu: skryté prvky a čáry, přepisy prvků, dočasné skrytí, výkres podhledů. */
const VIEW_KEEP = ['elementOverrides', 'hiddenElements', 'hiddenLines', 'temporary', 'ceilingSheet'] as const;
/** Situace navíc: výřez, podklady a posunutá čísla patří pozemku projektu. */
const SITE_KEEP = [...VIEW_KEEP, 'sitePlan', 'crop'] as const;

const FILTER_KEEP = ['cabinetIds', 'roomIds', 'viewId'] as const;
/** Filtr výkazu: výběr skříní, místností a pohledu patří cíli (zdroj ho nenese, schedule/filter-scope.ts). */
const filterOf = (r: Def) => (r['filter'] ?? {}) as Fields;

type States = Readonly<Record<Id, unknown>>;

export const SLOT_RULES: Readonly<Record<string, SlotRule>> = {
  'display.layers': { scope: (r) => String(r['kind']), single: true },
  'display.labelTypes': { scope: (r) => String(r['target']) },
  'display.styles': { keep: ['order'] },
  'display.layerCombinations': {
    merge: (inc, t) => ({ ...inc, states: { ...(t['states'] as States), ...(inc['states'] as States) } }),
  },
  views: {
    scope: (r) => String(r['storeyId']),
    candidate: (r) => r['saved'] === true,
    keep: (r) => (r['kind'] === 'site' ? SITE_KEEP : VIEW_KEEP),
  },
  // 3D pohled výkresu kusu patří kusu, i když se jmenuje jako pohled ve zdroji.
  views3d: { keep: VIEW_KEEP, candidate: (r) => !r['piece'] },
  schedules: {
    compare: (r) => ({ ...without(r, ['id']), filter: without(filterOf(r), FILTER_KEEP) }),
    merge: (inc, t) => ({
      ...inc,
      filter: { ...without(filterOf(inc), FILTER_KEEP), ...only(filterOf(t), FILTER_KEEP) },
    }),
  },
  // Pracovní kresby (blok profilu, obrys dílce) nejsou značky, i když se jmenují stejně.
  blocks: { candidate: (r) => isLibraryBlock(r as unknown as Block2D) },
  symbolCategories: { scope: (r) => String(r['kind']), orderIn: (r) => String(r['kind']), keep: ['order'] },
  // Složky jsou jen struktura: pohledy v nich patří projektu.
  viewFolders: { keep: ['order', 'items'] },
  // Složky výkresů smí mít stejný název, liší se předponou čísla (D.1, D.2).
  sheetFolders: { scope: (r) => String(r['prefix']), keep: ['order'] },
  // Skříň a sestava stejného názvu jsou dvě položky; přepsaná dostane vyšší verzi, aby ji kopie ve výkresu poznaly.
  atypLibrary: {
    scope: (r) => String(r['kind']),
    compare: (r) => itemContent(r as unknown as AtypLibraryItem),
    merge: (inc, t) => ({ ...inc, version: Math.max(Number(inc['version']), Number(t['version']) + 1) }),
  },
};

const ruleOf = (slot: string): SlotRule => SLOT_RULES[slot] ?? {};

/** Pole záznamu, která při přepsání zůstávají z cíle. */
const keptOf = (rule: SlotRule | undefined, rec: Def): readonly string[] =>
  (typeof rule?.keep === 'function' ? rule.keep(rec) : rule?.keep) ?? [];

/** Má část vlastní pořadí položek, které patří cíli? */
export const keepsOrder = (slot: string): boolean => {
  const keep = SLOT_RULES[slot]?.keep;
  return typeof keep === 'object' && keep.includes('order');
};

/** Záznam, který by přepsání zapsalo do cíle: obsah zdroje, id a pole `keep` z cíle. */
export function mergedOnto(slot: string, incoming: Def, target: Def): Def {
  const rule = ruleOf(slot);
  const base = rule.merge ? rule.merge(incoming, target) : incoming;
  const out: Record<string, unknown> = { ...base, id: target.id };
  const keep = keptOf(rule, target);
  return { ...without(out, keep), ...only(target, keep) } as Def;
}

/** Obsah k porovnání a otisku: bez id a bez polí, která patří cíli. */
export function comparable(slot: string, rec: Def): Record<string, unknown> {
  const rule = ruleOf(slot);
  return rule.compare?.(rec) ?? without(rec, ['id', ...keptOf(rule, rec)]);
}

export const sameDef = (slot: string, a: Def, b: Def): boolean =>
  sameContent(comparable(slot, a), comparable(slot, b));

/** „Název (2)“, „Název (3)“… – kopie vzniklá dřívějším přenosem v režimu „ponechat obě“. */
export function isNumberedCopy(name: unknown, base: unknown): boolean {
  if (typeof name !== 'string' || typeof base !== 'string' || !name.startsWith(`${base} (`)) return false;
  return /^\(\d+\)$/.test(name.slice(base.length + 1));
}

/** Záznam cíle se stejným názvem (ve stejném rozsahu); při více shodách přednostně stejné id. */
export function pairByName(slot: string, rec: Def, all: readonly Def[]): Def | undefined {
  const rule = ruleOf(slot);
  const scope = rule.scope?.(rec);
  const hits = all.filter(
    (t) =>
      t.name === rec.name &&
      typeof t.name === 'string' &&
      (!rule.candidate || rule.candidate(t)) &&
      (!rule.scope || rule.scope(t) === scope),
  );
  return hits.find((t) => t.id === rec.id) ?? hits[0];
}

/** Záznam cíle se stejným id (propojené modely: položka přejmenovaná v projektu nebo v šabloně). */
export function pairById(slot: string, id: Id, all: readonly Def[]): Def | undefined {
  const rule = ruleOf(slot);
  return all.find((t) => t.id === id && (!rule.candidate || rule.candidate(t)));
}

/** Názvy obsazené ve stejném rozsahu (pohled: stejné podlaží). */
export function takenNames(slot: string, rec: Def, all: readonly Def[]): Set<unknown> {
  const rule = ruleOf(slot);
  const scope = rule.scope?.(rec);
  return new Set(all.filter((t) => !rule.scope || rule.scope(t) === scope).map((t) => t.name));
}

export const isSingle = (slot: string): boolean => ruleOf(slot).single === true;

type Recs = Readonly<Record<Id, Def>>;

/** Projekt s vypsanými typy popisek, i když je ještě neměnil (balíček si drží jen to, co nese). */
export function withOwnLabelTypes(m: Model): Model {
  const labelTypes = labelTypesOf(m.display);
  return labelTypes === m.display.labelTypes ? m : { ...m, display: { ...m.display, labelTypes } };
}

/** Záznamy části modelu nebo nastavení zobrazení („display.styles“). */
export const recordsOf = (m: Model, slot: string): Recs =>
  (slot.startsWith('display.')
    ? (m.display as unknown as Record<string, Recs>)[slot.slice(8)]
    : (m[slot as RecordPart] as unknown as Recs)) ?? {};

export function putDef(m: Model, slot: string, rec: Def): Model {
  if (!slot.startsWith('display.'))
    return { ...m, [slot]: { ...recordsOf(m, slot), [rec.id]: rec } } as Model;
  return { ...m, display: { ...m.display, [slot.slice(8)]: { ...recordsOf(m, slot), [rec.id]: rec } } };
}
