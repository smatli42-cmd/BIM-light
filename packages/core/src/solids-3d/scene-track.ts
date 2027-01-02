// Vstupy výpočtu těles zapsané automaticky (nález 55-1): výpočet dostane model, který si pamatuje, co z něj přečetl
// – záznamy prvků po jednom, tabulky typů a nastavení celé. Výsledek platí, dokud jsou přečtená data táž (model je
// neměnný, stejný objekt = stejná data). Nová závislost v jádře se tak do vstupů dostane sama.
import type { Id } from '../ids/global-id.ts';
import { watchReads } from '../memo/model-parts.ts';
import { noteValues } from '../memo/read-value.ts';
import type { Category } from '../model/categories.ts';
import type { Element, Model } from '../model/types.ts';
import { ITEM_PARTS } from '../rules/items.ts';
import { sameData } from './same-data.ts';

/** Přečtený vstup: odkud ho v modelu vzít a co tam bylo. */
interface Read {
  readonly at: (m: Model) => unknown;
  readonly value: unknown;
  /** Mezivýsledek (memo/read-value.ts): platí i jiný objekt se stejným obsahem. */
  readonly byData?: true;
}

type Rows = Readonly<Record<Id, unknown>>;
type Key = keyof Model;

/** Tabulky, kde se sleduje každý záznam zvlášť (kusy v modelu); ostatní (typy, nastavení) jako celek. */
const BY_ROW: ReadonlySet<Key> = new Set<Key>([...ITEM_PARTS, 'relations', 'furnitureAssemblies']);

const byCategory = new WeakMap<object, Map<string, Rows>>();

/** Prvky daných kategorií (pamatuje se pro tabulku prvků). */
function elementsOf(m: Model, seen: readonly Category[]): Rows {
  const key = seen.join();
  const own = byCategory.get(m.elements) ?? new Map<string, Rows>();
  byCategory.set(m.elements, own);
  let rows = own.get(key);
  if (!rows) {
    const list = Object.values(m.elements).filter((e: Element) => seen.includes(e.category));
    own.set(key, (rows = Object.fromEntries(list.map((e) => [e.id, e]))));
  }
  return rows;
}

// Odkud vstup vzít: funkce vznikají tady, ne uvnitř výpočtu – jinak by s sebou v mezipaměti držely celý model,
// ze kterého se počítalo, i všechno, co je k němu zapamatované (každý kus nábytku v řezu jiný starý model).
const partOf = (part: Key) => (m: Model) => m[part] as unknown;
const rowOf = (part: Key, id: string) => (m: Model) => (m[part] as Rows | undefined)?.[id];
const rowsOf =
  (part: Key, seen: readonly Category[] | null) =>
  (m: Model): Rows =>
    part === 'elements' && seen ? elementsOf(m, seen) : (m[part] as Rows);

/** Tabulka, která zapisuje čtené záznamy; při výčtu ukáže řádky `rows`, podle id vydá každý záznam. */
function trackTable(m: Model, part: Key, rows: (m: Model) => Rows, note: (key: string, r: Read) => void) {
  const all = m[part] as Rows;
  const own = rows(m);
  const read = (id: string) => {
    note(`${part}/${id}`, { at: rowOf(part, id), value: all[id] });
    return all[id];
  };
  return new Proxy(
    { ...own },
    {
      get: (_, id) => (typeof id === 'string' ? read(id) : undefined),
      has: (_, id) => typeof id === 'string' && read(id) !== undefined,
      ownKeys: () => {
        note(`${part}/*`, { at: rows, value: own });
        return Object.keys(own);
      },
    },
  );
}

/** Model pro jeden výpočet a vstupy, které z něj výpočet přečetl. */
export interface TrackedModel {
  readonly model: Model;
  readonly reads: ReadonlyMap<string, Read>;
}

/**
 * Model zapisující vstupy. `seen` = kategorie prvků, které výpočet prochází výčtem (schodiště hledá desky, ne
 * stěny) – změna ostatních ho neruší; null = všechny. Podle id dostane výpočet každý prvek.
 */
export function trackModel(m: Model, seen: readonly Category[] | null = null): TrackedModel {
  const reads = new Map<string, Read>();
  const note = (key: string, r: Read) => void (reads.has(key) || reads.set(key, r));
  const tables = new Map<Key, unknown>();
  const model = watchReads({} as Model);
  tracked.set(model, { base: m, seen, note });
  for (const part of Object.keys(m) as Key[])
    Object.defineProperty(model, part, {
      enumerable: true,
      configurable: true,
      get: () => {
        if (!BY_ROW.has(part)) {
          note(part, { at: partOf(part), value: m[part] });
          return m[part];
        }
        if (!tables.has(part)) tables.set(part, trackTable(m, part, rowsOf(part, seen), note));
        return tables.get(part);
      },
    });
  noteValues(model, (key, at) => {
    const known = reads.get(key);
    if (known) return known.value as ReturnType<typeof at>;
    const value = at(m);
    reads.set(key, { at, value, byData: true });
    return value;
  });
  return { model, reads };
}

/** Zapisující model → odkud čte a kam zapisuje (pro výpočet uvnitř výpočtu). */
const tracked = new WeakMap<
  Model,
  {
    readonly base: Model;
    readonly seen: readonly Category[] | null;
    readonly note: (key: string, r: Read) => void;
  }
>();

/** Kolik podob téhož výpočtu si záznam drží (sada kategorií, model před krokem a po něm). */
const SHARED = 4;

/**
 * Společný výpočet uvnitř sledovaných výpočtů: tělesa skříně chce každý řez, pohled i její značky. Spočítá se jednou;
 * další dostanou hotový výsledek a do vstupů si zapíšou všechno, co přečetl. Mimo sledovaný výpočet jen `build`.
 */
export function sharedBuild<E extends object, T>(build: (m: Model, el: E) => T): (m: Model, el: E) => T {
  type Known = Entry<T> & { readonly seen: string };
  const known = new WeakMap<E, Known[]>();
  return (m, el) => {
    const outer = tracked.get(m);
    if (!outer) return build(m, el);
    const seen = outer.seen?.join() ?? '*';
    const list = known.get(el) ?? [];
    known.set(el, list);
    let hit = list.find((e) => e.seen === seen && readsHold(e.reads, outer.base));
    if (!hit) {
      const own = trackModel(outer.base, outer.seen);
      hit = { seen, key: [], value: build(own.model, el), reads: own.reads };
      list.push(hit);
      if (list.length > SHARED) list.shift();
    }
    for (const [key, r] of hit.reads) outer.note(key, r);
    return hit.value;
  };
}

/** Platí výsledek i pro model `m`? (Přečtené záznamy a tabulky jsou tytéž, výčty mají stejné záznamy.) */
export function readsHold(reads: ReadonlyMap<string, Read>, m: Model): boolean {
  for (const [key, r] of reads) {
    const now = r.at(m);
    if (now === r.value) continue;
    if (r.byData ? sameData(now, r.value) : key === 'elements/*' && sameRows(now as Rows, r.value as Rows))
      continue;
    return false;
  }
  return true;
}

/** Stejné záznamy (totožností) ve stejném pořadí. */
function sameRows(a: Rows, b: Rows): boolean {
  const [ka, kb] = [Object.keys(a), Object.keys(b)];
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]);
}

interface Entry<T> {
  readonly key: readonly unknown[];
  readonly reads: ReadonlyMap<string, Read>;
  readonly value: T;
}

/** Výsledky po prvcích: platný se vrátí beze změny, jinak se spočítá znovu; co se nepoužije, vypadne. */
export class TrackedCache<T> {
  private old = new Map<Id, Entry<T>>();
  private now = new Map<Id, Entry<T>>();

  /** Začátek průchodu modelem. */
  begin() {
    this.old = this.now;
    this.now = new Map();
  }

  take(
    m: Model,
    id: Id,
    ask: { key: readonly unknown[]; seen: readonly Category[] | null; keep: (old: T, next: T) => T },
    build: (m: Model) => T,
  ): T {
    const hit = this.old.get(id);
    if (hit && sameData(hit.key, ask.key) && readsHold(hit.reads, m)) {
      this.now.set(id, hit);
      return hit.value;
    }
    const { model, reads } = trackModel(m, ask.seen);
    const next = build(model);
    const value = hit ? ask.keep(hit.value, next) : next;
    this.now.set(id, { key: ask.key, reads, value });
    return value;
  }

  /** Objekt, který se vymění s každým přepočtem prvku (klíč navazujících výpočtů). */
  token(id: Id): unknown {
    return this.now.get(id)?.reads;
  }
}
