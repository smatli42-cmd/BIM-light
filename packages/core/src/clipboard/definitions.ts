// Definice z balíčku v cílovém projektu (základ 21; Revit Copy / Paste a Transfer Project Standards, Archicad
// atributy – docs/STAV-kopie-mezi-projekty.md). Definice se stejným obsahem, která v projektu už je (stejný
// původ v knihovně nebo stejný název), se použije; jinak se přidá kopie, při shodném názvu s příponou „(2)“.
// Skupina anotací se páruje podle názvu (jako vrstva v Archicadu). Postup od listů: šrafy a materiály dřív
// než skladby a typy, aby se obsah porovnával s už přeloženými odkazy.
import { isGlobalId, type Id, type IdGenerator } from '../ids/index.ts';
import { allIds } from '../integrity/check-structure.ts';
import { RECORD_PARTS, type RecordPart } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import { ITEM_PARTS } from '../rules/items.ts';
import { remapIds, sameContent, stringsIn } from './remap.ts';
import type { DefinitionUse } from './types.ts';

type Def = { readonly id: Id; readonly name?: unknown; readonly source?: unknown } & Record<string, unknown>;
type Recs = Readonly<Record<Id, Def>>;

/** Části s definicemi: vše, co není prvek ani stavba projektu, a šrafy a skupiny anotací zobrazení. */
const NOT_DEFS = new Set<string>([...ITEM_PARTS, 'storeys', 'buildings', 'relations']);
export const DEFINITION_SLOTS: readonly string[] = [
  ...RECORD_PARTS.filter((p) => !NOT_DEFS.has(p)),
  'display.layers',
  'display.hatches',
];

export const recordsOf = (m: Model, slot: string): Recs =>
  (slot.startsWith('display.')
    ? (m.display as unknown as Record<string, Recs>)[slot.slice(8)]
    : (m[slot as RecordPart] as unknown as Recs)) ?? {};

function putDef(m: Model, slot: string, rec: Def): Model {
  if (!slot.startsWith('display.'))
    return { ...m, [slot]: { ...recordsOf(m, slot), [rec.id]: rec } } as Model;
  return { ...m, display: { ...m.display, [slot.slice(8)]: { ...recordsOf(m, slot), [rec.id]: rec } } };
}

const strip = ({ id: _i, name: _n, source: _s, ...rest }: Def) => rest;

function sameSource(a: unknown, b: unknown): boolean {
  const x = a as { libraryId?: string; itemId?: string } | undefined;
  const y = b as { libraryId?: string; itemId?: string } | undefined;
  return !!x?.itemId && x.libraryId === y?.libraryId && x.itemId === y?.itemId;
}

function uniqueName(existing: readonly Def[], name: string): string {
  const used = new Set(existing.map((d) => d.name));
  if (!used.has(name)) return name;
  for (let n = 2; ; n++) if (!used.has(`${name} (${n})`)) return `${name} (${n})`;
}

/** Úroveň priority spojování materiálu: stejné id, nebo úroveň se stejným názvem; jinak podle kategorie. */
function withJoinLevel(rec: Def, pkg: Model, target: Model): Def {
  const id = rec['joinLevelId'] as Id | null | undefined;
  const levels = target.joinPriorities.levels;
  if (!id || levels.some((l) => l.id === id)) return rec;
  const name = pkg.joinPriorities.levels.find((l) => l.id === id)?.name;
  return { ...rec, joinLevelId: levels.find((l) => l.name === name)?.id ?? null };
}

/** Definice cílového projektu, kterou jde použít místo `rec`. */
function match(slot: string, rec: Def, target: Model): Def | undefined {
  const all = Object.values(recordsOf(target, slot));
  if (slot === 'display.layers') return all.find((t) => t.name === rec.name && t['kind'] === rec['kind']);
  const same = (t: Def) => sameContent(strip(t), strip(rec));
  const own = recordsOf(target, slot)[rec.id];
  if (own && same(own)) return own;
  return all.find((t) => same(t) && (t.name === rec.name || sameSource(t.source, rec.source)));
}

export interface DefinitionImport {
  /** Cílový model s přidanými definicemi. */
  readonly model: Model;
  /** Id definice v balíčku → id v cílovém projektu. */
  readonly map: ReadonlyMap<Id, Id>;
  /** Id přidaných definic. */
  readonly added: readonly Id[];
  readonly uses: readonly DefinitionUse[];
}

interface Pending {
  readonly slot: string;
  readonly rec: Def;
}

/** Další definice k vyřízení: ta, jejíž odkazy na jiné definice balíčku jsou už přeložené. */
function nextReady(pending: Pending[], ids: ReadonlySet<Id>, map: ReadonlyMap<Id, Id>): Pending {
  const ready = (p: Pending) =>
    [...stringsIn(p.rec)].every((s) => s === p.rec.id || !ids.has(s) || map.has(s));
  const i = Math.max(0, pending.findIndex(ready));
  return pending.splice(i, 1)[0] as Pending;
}

/** Přidá do cílového projektu definice z balíčku, které v něm nejsou; vrací i mapu id. */
export function importDefinitions(target: Model, pkg: Model, newId: IdGenerator): DefinitionImport {
  const pending: Pending[] = DEFINITION_SLOTS.flatMap((slot) =>
    Object.values(recordsOf(pkg, slot)).map((rec) => ({ slot, rec })),
  );
  const ids = new Set(pending.map((p) => p.rec.id));
  const taken = allIds(target);
  const map = new Map<Id, Id>();
  const added: Id[] = [];
  const uses: DefinitionUse[] = [];
  let m = target;
  while (pending.length) {
    const { slot, rec: raw } = nextReady(pending, ids, map);
    const changed = new Map([...map].filter(([a, b]) => a !== b && a !== raw.id));
    let rec = remapIds(raw, { exact: changed, inner: new Map() });
    if (slot === 'materials') rec = withJoinLevel(rec, pkg, target);
    const name = typeof rec.name === 'string' ? rec.name : '';
    const hit = match(slot, rec, m);
    if (hit) {
      map.set(raw.id, hit.id);
      uses.push({ part: slot, name, action: 'reuse', as: typeof hit.name === 'string' ? hit.name : name });
      continue;
    }
    // Čitelné id knihovny („mat-roof-tiles“) zůstane, GlobalId vždy nové (řada id cíle by ho mohla zopakovat).
    const keep = !isGlobalId(raw.id) && !taken.has(raw.id) && !recordsOf(m, slot)[raw.id];
    const id = keep ? raw.id : newId();
    const as = name ? uniqueName(Object.values(recordsOf(m, slot)), name) : name;
    m = putDef(m, slot, { ...rec, id, ...(name && { name: as }) });
    taken.add(id);
    map.set(raw.id, id);
    added.push(id);
    uses.push({ part: slot, name, action: as === name ? 'add' : 'rename', as });
  }
  return { model: m, map, added, uses };
}
