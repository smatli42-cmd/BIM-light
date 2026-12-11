// Trvale smazané dílce (připomínka uživatele 2026-12-11 – 3; základ 16 ruční úprava se zámkem): klíče `gen`
// smazaných dílců obsahují cestu přihrádky (front:<cesta>:<i>, shelf:…, drawer:…:<díl>). Dělení a sloučení
// přihrádky cesty mění, takže smazání se přenese na nové cesty – smazaná dvířka po rozdělení nevzniknou.
import type { GridPath } from '../panel-grid/types.ts';
import { spaceKey } from './spaces.ts';

const PARTS = /^(front|shelf|drawer):([^:]+):(\d+)(:.*)?$/;

/** Smazané klíče přihrádky `from` přenesené na přihrádky `to` (čelo: smazané čelo = žádné čelo v dílech). */
function carry(removed: readonly string[], from: string, to: readonly string[]): string[] {
  const out = new Set(removed);
  for (const g of removed) {
    const m = PARTS.exec(g);
    if (!m || m[2] !== from) continue;
    const idx = m[1] === 'front' ? ['0', '1'] : [m[3] as string];
    for (const t of to) for (const i of idx) out.add(`${m[1]}:${t}:${i}${m[4] ?? ''}`);
  }
  return [...out];
}

/** Rozdělení přihrádky `path` na `n` dílů. */
export const removedAfterSplit = (removed: readonly string[] | undefined, path: GridPath, n: number) =>
  removed?.length
    ? carry(
        removed,
        spaceKey(path),
        Array.from({ length: n }, (_, i) => spaceKey([...path, i])),
      )
    : removed;

/** Sloučení dělení na `at`: zůstane obsah první přihrádky (cesta `first`). */
export const removedAfterMerge = (removed: readonly string[] | undefined, at: GridPath, first: GridPath) =>
  removed?.length ? carry(removed, spaceKey(first), [spaceKey(at)]) : removed;
