// Import souboru knihovny nábytku (maketa docs/maketa-moje-atypy.md bod 6, A5b-2): seznam položek souboru se
// stavem proti knihovně (nová / máš vN · v souboru vM / stejnou verzi už máš / máš novější) a volbou u
// položky, kterou už knihovna má: Nahradit / Ponechat obě („Název (2)“, nové id) / Přeskočit. Kategorie se
// dá u každé položky změnit. Čisté funkce – volá je úložiště aplikace i dotaz atypLibrary.import.
import { freeName, isDefaultCategory } from './categories.ts';
import type { AtypLibraryData } from './manage.ts';
import type { AtypEntry } from './types.ts';

/** new = v knihovně není, newer = soubor má novější, same = stejná verze, older = knihovna má novější. */
export type ImportStatus = 'new' | 'newer' | 'same' | 'older';
export const IMPORT_CHOICES = ['replace', 'both', 'skip'] as const;
export type ImportChoice = (typeof IMPORT_CHOICES)[number];

export interface ImportRow {
  readonly id: string;
  readonly name: string;
  readonly kind: AtypEntry['kind'];
  readonly category: string;
  readonly version: number;
  readonly status: ImportStatus;
  /** Verze v knihovně (chybí u nové). */
  readonly have?: number;
  /** Výchozí volba: nová a novější nahrát, stejná a starší přeskočit. */
  readonly choice: ImportChoice;
}

/**
 * Položky knihovny, se kterými se položky souboru potkají (pořadí podle souboru): stejné id, jinak stejný název
 * a druh. Podle názvu jen jednou – druhá položka souboru se stejným názvem je nová.
 */
function matches(lib: AtypLibraryData, incoming: readonly AtypEntry[]): (AtypEntry | undefined)[] {
  const byId = incoming.map((e) => lib.entries.find((x) => x.id === e.id));
  const taken = new Set(byId);
  return incoming.map((e, i) => {
    if (byId[i]) return byId[i];
    const named = lib.entries.find((x) => x.name === e.name && x.kind === e.kind && !taken.has(x));
    if (named) taken.add(named);
    return named;
  });
}

export function importPlan(lib: AtypLibraryData, incoming: readonly AtypEntry[]): ImportRow[] {
  const olds = matches(lib, incoming);
  return incoming.map((e, i) => {
    const old = olds[i];
    const base = { id: e.id, name: e.name, kind: e.kind, category: e.category, version: e.version };
    if (!old) return { ...base, status: 'new', choice: 'replace' };
    const status: ImportStatus =
      e.version > old.version ? 'newer' : e.version === old.version ? 'same' : 'older';
    return { ...base, status, have: old.version, choice: status === 'newer' ? 'replace' : 'skip' };
  });
}

export interface ImportPick {
  readonly choice?: ImportChoice;
  readonly category?: string;
}

export interface ImportOutcome {
  readonly library: AtypLibraryData;
  /** Zapsané položky (nové i nahrazené; nahrazená drží id položky knihovny). */
  readonly written: readonly AtypEntry[];
  readonly added: readonly string[];
  readonly replaced: readonly string[];
  readonly skipped: readonly string[];
}

/**
 * Provede import podle voleb (`picks` podle id položky souboru; chybí = výchozí volba plánu). Nahradit =
 * položka převezme id knihovny (kopie ve výkresech poznají novou verzi), verze aspoň o 1 vyšší. `own` = vlastní
 * kategorie souboru (i prázdné).
 */
export function applyImport(
  lib: AtypLibraryData,
  incoming: readonly AtypEntry[],
  picks: Readonly<Record<string, ImportPick>>,
  newId: () => string,
  own: readonly string[] = [],
): ImportOutcome {
  let entries = [...lib.entries];
  const out = { written: [] as AtypEntry[], added: [] as string[] };
  const replaced: string[] = [];
  const skipped: string[] = [];
  const rows = importPlan(lib, incoming);
  const olds = matches(lib, incoming);
  const free = (name: string) =>
    freeName(
      entries.map((x) => x.name),
      name,
    );
  incoming.forEach((e0, i) => {
    const row = rows[i];
    const pick = picks[e0.id] ?? {};
    const choice = pick.choice ?? row?.choice ?? 'replace';
    const e = { ...e0, category: pick.category?.trim() || e0.category };
    const id = olds[i]?.id ?? e.id;
    const old = entries.find((x) => x.id === id);
    if (choice === 'skip') return void skipped.push(e.name);
    let next: AtypEntry;
    if (!old) {
      // Stejný název měla už jiná položka souboru: obě zůstanou.
      const same = entries.some((x) => x.name === e.name && x.kind === e.kind);
      next = same ? { ...e, name: free(e.name) } : e;
    } else if (choice === 'both')
      next = {
        ...e,
        id: newId(),
        name: free(e.name),
        version: 1,
      };
    else {
      next = { ...e, id: old.id, version: Math.max(e.version, old.version + 1) };
      entries = entries.filter((x) => x.id !== old.id);
      replaced.push(e.name);
    }
    if (!old || choice === 'both') out.added.push(next.name);
    entries.push(next);
    out.written.push(next);
  });
  const cats = incoming.map((e) => picks[e.id]?.category?.trim() || e.category);
  const categories = [...lib.categories, ...[...cats, ...own].filter((c) => c && !isDefaultCategory(c))];
  return { library: { entries, categories: [...new Set(categories)] }, ...out, replaced, skipped };
}
