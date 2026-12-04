// Sloučení importovaného balíčku zobrazení s projektem (katalog pohledů: Import a export).
// Při shodě názvů: nahradit (zachová id, pohledy dál fungují), nebo ponechat obě (nové id, název „(2)“,
// při dalším importu „(3)“…, revize 35-2).
import type { Id, IdGenerator } from '../ids/index.ts';
import type { DisplaySettings, LayerCombination, OverrideCombination, Style } from './types.ts';

export type ImportMode = 'replace' | 'keep-both';

type Named = { readonly id: Id; readonly name: string };
type CollectionKey = 'layers' | 'layerCombinations' | 'rules' | 'overrideCombinations' | 'styles';
const KEYS: CollectionKey[] = ['layers', 'layerCombinations', 'rules', 'overrideCombinations', 'styles'];

export type ImportPreview = Readonly<
  Record<CollectionKey, { readonly add: number; readonly replace: number }>
>;

const byName = (rec: Readonly<Record<Id, Named>>, name: string) =>
  Object.values(rec).find((x) => x.name === name);

/** Náhled importu: kolik položek přibude a kolik se nahradí (při režimu „nahradit“). */
export function previewImport(current: DisplaySettings, incoming: DisplaySettings): ImportPreview {
  const entries = KEYS.map((key) => {
    const items = Object.values(incoming[key] as Record<Id, Named>);
    const replace = items.filter((i) => byName(current[key] as Record<Id, Named>, i.name)).length;
    return [key, { add: items.length - replace, replace }] as const;
  });
  return Object.fromEntries(entries) as ImportPreview;
}

/** První volný název „… (2)“, „… (3)“… mezi názvy projektu i už dovezenými (revize 35-2). */
function freeName(name: string, taken: Set<string>): string {
  let n = 2;
  while (taken.has(`${name} (${n})`)) n++;
  return `${name} (${n})`;
}

function planIds(current: DisplaySettings, incoming: DisplaySettings, mode: ImportMode, newId: IdGenerator) {
  const idMap = new Map<Id, Id>();
  const names = new Map<Id, string>();
  for (const key of KEYS) {
    const existing = current[key] as Record<Id, Named>;
    const taken = new Set(Object.values(existing).map((x) => x.name));
    for (const item of Object.values(incoming[key] as Record<Id, Named>)) {
      const same = byName(existing, item.name);
      if (same && mode === 'replace') idMap.set(item.id, same.id);
      else idMap.set(item.id, existing[item.id] ? newId() : item.id);
      const name = same && mode === 'keep-both' ? freeName(item.name, taken) : item.name;
      taken.add(name);
      names.set(item.id, name);
    }
  }
  return { idMap, names };
}

function mergeInto<T extends Named>(
  current: DisplaySettings,
  incoming: DisplaySettings,
  key: CollectionKey,
  fn: (x: T) => T,
): Record<Id, T> {
  const out = { ...(current[key] as unknown as Record<Id, T>) };
  for (const item of Object.values(incoming[key] as unknown as Record<Id, T>)) {
    const mapped = fn(item);
    out[mapped.id] = mapped;
  }
  return out;
}

/**
 * Pera, výchozí grafika, grafika kategorií a velikosti na papíře v režimu „nahradit“ (revize 35-1). Balíček
 * ze starší verze programu nemusí mít všechno (výškové kóty, elektro, střechy a trámy přibyly migrací
 * projektu, ne balíčku): co balíček má, to nahradí, co nemá, zůstane z projektu – jako Přenést standardy
 * projektu v Revitu. Grafika kategorie se nahrazuje celá (chybějící vlastnost v ní znamená „podle výchozí“).
 */
function replacedGlobals(current: DisplaySettings, incoming: DisplaySettings) {
  return {
    penTable: incoming.penTable,
    baseGraphics: { ...current.baseGraphics, ...incoming.baseGraphics },
    categoryGraphics: { ...current.categoryGraphics, ...incoming.categoryGraphics },
    paperSizes: { ...current.paperSizes, ...incoming.paperSizes },
  };
}

/** Sloučí balíček do nastavení projektu. */
export function mergeDisplay(
  current: DisplaySettings,
  incoming: DisplaySettings,
  mode: ImportMode,
  newId: IdGenerator,
): DisplaySettings {
  const { idMap, names } = planIds(current, incoming, mode, newId);
  const id = (x: Id) => idMap.get(x) ?? x;
  const base = <T extends Named>(item: T): T => ({
    ...item,
    id: id(item.id),
    name: names.get(item.id) ?? item.name,
  });
  const remap = {
    layerCombinations: (c: LayerCombination): LayerCombination => ({
      ...base(c),
      states: Object.fromEntries(Object.entries(c.states).map(([k, v]) => [id(k), v])),
    }),
    overrideCombinations: (c: OverrideCombination): OverrideCombination => ({
      ...base(c),
      ruleIds: c.ruleIds.map(id),
    }),
    styles: (s: Style): Style => ({
      ...base(s),
      layerCombinationId: id(s.layerCombinationId),
      overrideCombinationId: id(s.overrideCombinationId),
      defaultAnnotationLayerId: id(s.defaultAnnotationLayerId),
    }),
  };
  const merge = <T extends Named>(key: CollectionKey, fn: (x: T) => T) =>
    mergeInto(current, incoming, key, fn);
  return {
    ...current,
    layers: merge('layers', base),
    rules: merge('rules', base),
    layerCombinations: merge('layerCombinations', remap.layerCombinations),
    overrideCombinations: merge('overrideCombinations', remap.overrideCombinations),
    styles: merge('styles', remap.styles),
    ...(mode === 'replace' ? replacedGlobals(current, incoming) : {}),
    // Šrafy mají stabilní id (slug): „nahradit“ vezme importované, „ponechat obě“ nechá projektové.
    hatches:
      mode === 'replace'
        ? { ...current.hatches, ...incoming.hatches }
        : { ...incoming.hatches, ...current.hatches },
  };
}
