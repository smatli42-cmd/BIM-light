// Definice z balíčku v cílovém projektu (základ 21; Revit Copy / Paste a Transfer Project Standards, Archicad
// atributy – docs/STAV-kopie-mezi-projekty.md). Jeden mechanismus pro schránku mezi projekty i Převzít
// nastavení (návrh šablon a pohledů 5): definice se stejným obsahem, která v projektu už je, se použije; při
// stejném názvu s jiným obsahem rozhoduje režim – přepsat (zachová id cíle), jen nové (použije se cílová),
// ponechat obě (kopie „Název (2)“, výchozí u schránky). Postup od listů: šrafy a materiály dřív než skladby
// a typy, aby se obsah porovnával s už přeloženými odkazy.
import { isGlobalId, type Id, type IdGenerator } from '../ids/index.ts';
import { allIds } from '../integrity/check-structure.ts';
import { RECORD_PARTS } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import { ITEM_PARTS } from '../rules/items.ts';
import { decide, nameOf, type CollisionMode } from './def-decide.ts';
import { comparable, putDef, recordsOf, withOwnLabelTypes, type Def } from './def-rules.ts';
import { remapIds, stringsIn } from './remap.ts';
import type { DefinitionUse } from './types.ts';

export { putDef, recordsOf };
export type { CollisionMode };

/** Části s definicemi: vše, co není prvek ani stavba projektu, a šrafy a skupiny anotací zobrazení. */
const NOT_DEFS = new Set<string>([...ITEM_PARTS, 'storeys', 'buildings', 'relations', 'furnitureAssemblies']);
export const DEFINITION_SLOTS: readonly string[] = [
  ...RECORD_PARTS.filter((p) => !NOT_DEFS.has(p)),
  'display.layers',
  'display.hatches',
  'display.appearances',
  'display.labelTypes',
];

/** Úroveň priority spojování materiálu: stejné id, nebo úroveň se stejným názvem; jinak podle kategorie. */
function withJoinLevel(rec: Def, pkg: Model, target: Model): Def {
  const id = rec['joinLevelId'] as Id | null | undefined;
  const levels = target.joinPriorities.levels;
  if (!id || levels.some((l) => l.id === id)) return rec;
  const name = pkg.joinPriorities.levels.find((l) => l.id === id)?.name;
  return { ...rec, joinLevelId: levels.find((l) => l.name === name)?.id ?? null };
}

export interface ImportOptions {
  /** Části k přenosu (výchozí `DEFINITION_SLOTS`). */
  readonly slots?: readonly string[];
  /** Režim při stejném názvu s jiným obsahem; výchozí „ponechat obě“ (schránka). */
  readonly mode?: (slot: string) => CollisionMode;
  /** Předem známé páry id zdroj → cíl (podlaží podle názvu). */
  readonly seed?: ReadonlyMap<Id, Id>;
  /** Nová definice si nechá id zdroje, je-li v cíli volné (Převzít nastavení); schránka dává GlobalId nové. */
  readonly keepIds?: boolean;
  /** Zdroj a cíl mají společný původ (projekt a jeho šablona): přejmenovaná položka se spáruje podle id. */
  readonly linked?: boolean;
  /** Název je součást identity (převzetí nastavení): shoda obsahu pod jiným názvem se nepoužije. */
  readonly strictNames?: boolean;
  /** Otisk obsahu (porovnání se stavem při posledním převzetí); výsledek je v `uses` jako theirs / ours. */
  readonly fingerprint?: (content: unknown) => string;
  /** Záznam cíle (otisk `ours`) se nepřepíše ani v režimu „přepsat“ – vlastní změna, kterou si nikdo nevybral. */
  readonly keepOwn?: (slot: string, sourceId: Id, ours: string) => boolean;
}

export interface DefinitionImport {
  /** Cílový model s přidanými a přepsanými definicemi. */
  readonly model: Model;
  /** Id definice v balíčku → id v cílovém projektu. */
  readonly map: ReadonlyMap<Id, Id>;
  /** Id přidaných definic. */
  readonly added: readonly Id[];
  /** Id definic cíle, které se přepsaly (režim „přepsat“). */
  readonly overwritten: readonly Id[];
  readonly uses: readonly DefinitionUse[];
}

interface Pending {
  readonly slot: string;
  readonly rec: Def;
  /** Id jiných definic balíčku, na které záznam odkazuje. */
  readonly deps: readonly Id[];
}

function nextReady(pending: Pending[], map: ReadonlyMap<Id, Id>): Pending {
  const i = Math.max(
    0,
    pending.findIndex((p) => p.deps.every((d) => map.has(d))),
  );
  return pending.splice(i, 1)[0] as Pending;
}

function pendingOf(pkg: Model, slots: readonly string[]): Pending[] {
  const all = slots.flatMap((slot) => Object.values(recordsOf(pkg, slot)).map((rec) => ({ slot, rec })));
  const ids = new Set(all.map((p) => p.rec.id));
  return all.map((p) => ({
    ...p,
    deps: [...stringsIn(p.rec)].filter((s) => s !== p.rec.id && ids.has(s)),
  }));
}

/** Všechna id cíle, která nesmí dostat nová definice (záznamy modelu i nastavení zobrazení). */
export function takenIds(target: Model): Set<Id> {
  const out = allIds(target);
  for (const part of Object.values(target.display))
    if (part && typeof part === 'object' && !Array.isArray(part))
      for (const [id, rec] of Object.entries(part as Record<string, unknown>))
        if (rec && typeof rec === 'object' && (rec as { id?: unknown }).id === id) out.add(id);
  for (const l of target.joinPriorities.levels) out.add(l.id);
  return out;
}

/**
 * Id nové definice: čitelné id knihovny („mat-roof-tiles“) zůstane, GlobalId jen na přání (řada id cíle by ho
 * v testech mohla zopakovat, v aplikaci jsou id náhodná); nikdy id, které cíl už má.
 */
function idPicker(taken: Set<Id>, keepIds: boolean, newId: IdGenerator): (sourceId: Id) => Id {
  return (sourceId) => {
    let id = !taken.has(sourceId) && (keepIds || !isGlobalId(sourceId)) ? sourceId : newId();
    while (taken.has(id)) id = newId();
    taken.add(id);
    return id;
  };
}

function withLabelTypesOf(m: Model, from: Model): Model {
  if (m.display.labelTypes === from.display.labelTypes) return m;
  const { labelTypes: _full, ...display } = m.display;
  const own = from.display.labelTypes;
  return { ...m, display: { ...display, ...(own && { labelTypes: own }) } };
}

/** Přidá do cílového projektu definice z balíčku podle režimu; vrací i mapu id a co se s čím stalo. */
export function importDefinitions(
  target: Model,
  pkg: Model,
  newId: IdGenerator,
  o: ImportOptions = {},
): DefinitionImport {
  const pending = pendingOf(pkg, o.slots ?? DEFINITION_SLOTS);
  const map = new Map<Id, Id>(o.seed ?? []);
  const added: Id[] = [];
  const overwritten: Id[] = [];
  const claimed = new Set<Id>();
  const uses: DefinitionUse[] = [];
  const fp = (slot: string, rec: Def) => (o.fingerprint ? o.fingerprint(comparable(slot, rec)) : undefined);
  const full = withOwnLabelTypes(target);
  const freshId = idPicker(takenIds(full), o.keepIds === true, newId);
  let m = full;
  while (pending.length) {
    const { slot, rec: raw } = nextReady(pending, map);
    const changed = new Map([...map].filter(([a, b]) => a !== b && a !== raw.id));
    let rec = remapIds(raw, { exact: changed, inner: new Map() });
    if (slot === 'materials') rec = withJoinLevel(rec, pkg, m);
    const name = nameOf(rec);
    const use = (action: DefinitionUse['action'], hit: Def, theirs: Def, ours?: Def) => {
      map.set(raw.id, hit.id);
      claimed.add(hit.id);
      const prints = o.fingerprint ? { theirs: fp(slot, theirs), ...(ours && { ours: fp(slot, ours) }) } : {};
      const as = nameOf(hit) || name;
      uses.push({ part: slot, name, action, as, sourceId: raw.id, targetId: hit.id, ...prints });
    };
    const d = decide(slot, rec, m, {
      mode: o.mode?.(slot) ?? 'keep-both',
      linked: o.linked === true,
      strictNames: o.strictNames === true,
      claimed,
    });
    if ('hit' in d) use(d.kind, d.hit, d.theirs, d.hit);
    else if ('write' in d && o.keepOwn?.(slot, raw.id, fp(slot, d.ours) ?? ''))
      use('skip', d.ours, d.write, d.ours);
    else if ('write' in d) {
      m = putDef(m, slot, d.write);
      overwritten.push(d.write.id);
      use('overwrite', d.write, d.write, d.ours);
    } else {
      const fresh: Def = { ...rec, id: freshId(raw.id), ...(name && { name: d.as }) };
      m = putDef(m, slot, fresh);
      added.push(fresh.id);
      use(d.as === name ? 'add' : 'rename', fresh, fresh, d.ours);
    }
  }
  // Typy popisek beze změny se do projektu nevypisují.
  if (m.display.labelTypes === full.display.labelTypes) m = withLabelTypesOf(m, target);
  return { model: m, map, added, overwritten, uses };
}
