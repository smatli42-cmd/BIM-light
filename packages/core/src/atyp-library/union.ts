// Moje atypy z prohlížeče a z projektu v jednom seznamu (pokyn uživatele 2026-12-28): stejná položka jednou, stejné
// id nebo název s jiným obsahem obě. Nic nezapisuje; kam úprava řádku patří, říkají `browserId` a `projectId`.
import { atypContent, twinOf } from './project.ts';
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

/** Protějšky v projektu podle id prohlížeče: totéž id, pak stejný název, nakonec číslovaná kopie názvu. */
function pairs(browser: readonly AtypEntry[], project: readonly AtypEntry[]): Map<string, AtypEntry> {
  const out = new Map<string, AtypEntry>();
  const free = new Set(project);
  const take = (e: AtypEntry, hit: AtypEntry | undefined) => {
    if (!hit) return;
    out.set(e.id, hit);
    free.delete(hit);
  };
  const rest = () => browser.filter((e) => !out.has(e.id));
  for (const e of browser)
    take(
      e,
      project.find((x) => x.id === e.id && same(x, e)),
    );
  const named = (e: AtypEntry) => [...free].filter((x) => x.name === e.name);
  for (const e of rest()) take(e, twinOf(named(e), e));
  for (const e of rest()) take(e, twinOf([...free], e));
  return out;
}

export function libraryRows(browser: readonly AtypEntry[], project: readonly AtypEntry[]): LibraryRow[] {
  const byId = new Map(project.map((e) => [e.id, e]));
  const paired = pairs(browser, project);
  const rows = browser.map((entry): LibraryRow => {
    const hit = paired.get(entry.id);
    // Totéž id s jiným obsahem: na odkaz kopií ve výkresu slyší novější z obou.
    const own = byId.get(entry.id);
    const older = own && own !== hit && own.version > entry.version;
    const key = older ? entry.id + IN_BROWSER : entry.id;
    if (!hit) return { key, entry, browserId: entry.id };
    // Stejný obsah: název, verzi a kategorii dá vyšší verze.
    const shown = hit.version > entry.version ? { ...hit, id: entry.id } : entry;
    return { key, entry: shown, browserId: entry.id, projectId: hit.id };
  });
  const used = new Set([...paired.values()].map((e) => e.id));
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
