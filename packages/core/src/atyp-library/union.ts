// Moje atypy z prohlížeče a z projektu v jednom seznamu (pokyn uživatele 2026-12-28): stejná položka jednou, stejné
// id nebo název s jiným obsahem obě. Nic nezapisuje; kam úprava řádku patří, říkají `browserId` a `projectId`.
import { atypContent } from './project.ts';
import type { AtypEntry } from './types.ts';

export interface LibraryRow {
  /** Klíč řádku: id položky; starší podoba téhož id má za ním místo, kde leží. */
  readonly key: string;
  readonly entry: AtypEntry;
  /** Id v prohlížeči; chybí = jen v projektu. */
  readonly browserId?: string;
  /** Id v projektu; chybí = jen v prohlížeči. */
  readonly projectId?: string;
}

const IN_BROWSER = '@prohlizec';
const IN_PROJECT = '@projekt';

const same = (a: AtypEntry, b: AtypEntry) => atypContent(a) === atypContent(b);

export function libraryRows(browser: readonly AtypEntry[], project: readonly AtypEntry[]): LibraryRow[] {
  const byId = new Map(project.map((e) => [e.id, e]));
  const inBrowser = new Set(browser.map((e) => e.id));
  const used = new Set<string>();
  const rows = browser.map((entry): LibraryRow => {
    const own = byId.get(entry.id);
    const hit = own
      ? same(own, entry) && own
      : project.find(
          (e) =>
            !inBrowser.has(e.id) &&
            !used.has(e.id) &&
            e.name === entry.name &&
            e.kind === entry.kind &&
            same(e, entry),
        );
    if (hit) {
      used.add(hit.id);
      return { key: entry.id, entry, browserId: entry.id, projectId: hit.id };
    }
    // Totéž id s jiným obsahem: na odkaz kopií ve výkresu slyší novější z obou.
    const older = own && own.version > entry.version;
    return { key: older ? entry.id + IN_BROWSER : entry.id, entry, browserId: entry.id };
  });
  const taken = new Set(rows.map((r) => r.key));
  for (const entry of project)
    if (!used.has(entry.id)) {
      const key = taken.has(entry.id) ? entry.id + IN_PROJECT : entry.id;
      rows.push({ key, entry, projectId: entry.id });
    }
  return rows;
}

/** Řádek, na který odkazuje kopie ve výkresu: podle klíče, jinak podle id v projektu (tatáž položka má v prohlížeči jiné id). */
export const atypRow = (rows: readonly LibraryRow[], id: string): LibraryRow | undefined =>
  rows.find((r) => r.key === id) ?? rows.find((r) => r.projectId === id);
