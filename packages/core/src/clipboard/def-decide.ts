// Rozhodnutí o jedné definici zdroje v cíli (společné pro schránku mezi projekty i Převzít nastavení): použít
// stejnou, přepsat, přeskočit, nebo přidat – podle shody obsahu, názvu a režimu. Nic nezapisuje.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import {
  comparable,
  isNumberedCopy,
  isSingle,
  mergedOnto,
  pairById,
  pairByName,
  recordsOf,
  sameDef,
  takenNames,
  type Def,
} from './def-rules.ts';
import { sameContent } from './remap.ts';

/** Co se stane při stejném názvu s jiným obsahem. */
export type CollisionMode = 'overwrite' | 'new-only' | 'keep-both';

export interface DecideContext {
  readonly mode: CollisionMode;
  /** Zdroj a cíl jsou projekt a jeho šablona: přejmenovaná položka se spáruje podle id. */
  readonly linked: boolean;
  /** Název je součást identity (převzetí nastavení); schránka bere za shodu i jiný název. */
  readonly strictNames: boolean;
  /** Záznamy cíle už použité v tomto běhu – ty se nepřepíšou. */
  readonly claimed: ReadonlySet<Id>;
}

export type Decision =
  | { readonly kind: 'reuse' | 'skip'; readonly hit: Def; readonly theirs: Def }
  | { readonly kind: 'overwrite'; readonly write: Def; readonly ours: Def }
  | { readonly kind: 'add'; readonly as: string; readonly ours?: Def };

export const nameOf = (rec: Def): string => (typeof rec.name === 'string' ? rec.name : '');

const strip = ({ id: _i, name: _n, source: _s, ...rest }: Partial<Def>) => rest;

function sameSource(a: unknown, b: unknown): boolean {
  const x = a as { libraryId?: string; itemId?: string } | undefined;
  const y = b as { libraryId?: string; itemId?: string } | undefined;
  return !!x?.itemId && x.libraryId === y?.libraryId && x.itemId === y?.itemId;
}

function uniqueName(taken: ReadonlySet<unknown>, name: string): string {
  if (!taken.has(name)) return name;
  for (let n = 2; ; n++) if (!taken.has(`${name} (${n})`)) return `${name} (${n})`;
}

/** Definice cíle se stejným obsahem jako `rec`, kterou jde použít místo ní; `names` říká, které se zkoušejí. */
function match(slot: string, rec: Def, target: Model, names: (t: Def) => boolean): Def | undefined {
  const mine = strip(comparable(slot, rec) as Def);
  const recs = recordsOf(target, slot);
  const own = recs[rec.id];
  const all = own ? [own, ...Object.values(recs).filter((t) => t !== own)] : Object.values(recs);
  return all.find((t) => names(t) && sameContent(strip(comparable(slot, t) as Def), mine));
}

/** Co s definicí `rec` (odkazy už přeložené do cíle) udělat v cíli `target`. */
export function decide(slot: string, rec: Def, target: Model, c: DecideContext): Decision {
  // Schránka bere za shodu i jiný název (stejné id, kopie „(2)“, stejný původ v knihovně); převzetí nastavení
  // páruje podle názvu, kopii „(2)“ použije jen místo vytvoření další.
  const exact = (t: Def) => t.name === rec.name;
  const copy = (t: Def) => isNumberedCopy(t.name, rec.name);
  const loose = (t: Def) => exact(t) || copy(t) || t.id === rec.id || sameSource(t.source, rec.source);
  const hit = match(slot, rec, target, c.strictNames ? exact : loose);
  if (hit) return { kind: 'reuse', hit, theirs: hit };
  const all = Object.values(recordsOf(target, slot));
  const pair = pairByName(slot, rec, all) ?? (c.linked ? pairById(slot, rec.id, all) : undefined);
  if (pair) {
    const write = mergedOnto(slot, rec, pair);
    if (sameDef(slot, write, pair)) return { kind: 'reuse', hit: pair, theirs: pair };
    // Cíl použitý v tomto běhu se už nepřepíše (dva záznamy zdroje stejného názvu by se přepisovaly navzájem).
    if (c.mode === 'overwrite' && !c.claimed.has(pair.id)) return { kind: 'overwrite', write, ours: pair };
    if (c.mode === 'new-only' || isSingle(slot))
      return { kind: c.mode === 'new-only' ? 'skip' : 'reuse', hit: pair, theirs: write };
  }
  const name = nameOf(rec);
  const as = name ? uniqueName(takenNames(slot, rec, all), name) : name;
  // Místo další kopie „(3)“ se použije kopie se stejným obsahem z minula.
  const twin = c.strictNames && as !== name ? match(slot, rec, target, copy) : undefined;
  if (twin) return { kind: 'reuse', hit: twin, theirs: twin };
  return { kind: 'add', as, ...(pair && { ours: pair }) };
}
