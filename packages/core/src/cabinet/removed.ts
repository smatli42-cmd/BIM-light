// Trvale smazané dílce (připomínka uživatele 2026-12-11 – 3; základ 16 ruční úprava se zámkem): klíče `gen`
// smazaných dílců obsahují cestu přihrádky (front:<cesta>:<i>, shelf:…, drawer:…:<díl>, bar:…). Dělení
// a sloučení přihrádky cesty mění, takže smazání se přenese na nové cesty – smazaná dvířka po rozdělení
// nevzniknou. Index dílce zůstane (čelo zásuvky č. 3 → čelo č. 3 v každém dílu); pár dvířek dělený na
// sloupce dá levému dílu levá dvířka (index 0), pravému pravá (index 1).
import type { GridPath } from '../panel-grid/types.ts';
import { spaceKey } from './spaces.ts';

const GEN = /^(front|shelf|pullout|drawer|bar):([^:]+):(\d+)(:.*)?$/;
const CARRIED = new Set(['front', 'shelf', 'pullout', 'drawer']);

const pathOf = (k: string) => (k === 'r' ? [] : k.split('.').map(Number));
const under = (k: string, at: GridPath) => {
  const p = pathOf(k);
  return p.length >= at.length && at.every((v, i) => p[i] === v);
};

/** Rozdělení přihrádky `path` na `n` dílů; `pairCols` = pár dvířek dělený na sloupce. */
export function removedAfterSplit(
  removed: readonly string[] | undefined,
  path: GridPath,
  n: number,
  pairCols = false,
): readonly string[] | undefined {
  if (!removed?.length) return removed;
  const from = spaceKey(path);
  const out = new Set(removed);
  for (const g of removed) {
    const m = GEN.exec(g);
    if (!m || m[2] !== from || !CARRIED.has(m[1] as string)) continue;
    for (let k = 0; k < n; k++) {
      const child = spaceKey([...path, k]);
      if (m[1] === 'front' && pairCols) {
        if (m[3] === (k < n / 2 ? '0' : '1')) out.add(`front:${child}:0`);
      } else out.add(`${m[1]}:${child}:${m[3]}${m[4] ?? ''}`);
    }
  }
  return [...out];
}

/** Sloučení dělení na `at`: smazané dílce pod `at` zmizí, zůstanou jen ty z první přihrádky (`first`). */
export function removedAfterMerge(
  removed: readonly string[] | undefined,
  at: GridPath,
  first: GridPath,
): readonly string[] | undefined {
  if (!removed?.length) return removed;
  const src = spaceKey(first);
  const to = spaceKey(at);
  const out: string[] = [];
  for (const g of removed) {
    const m = GEN.exec(g);
    if (!m || !under(m[2] as string, at)) out.push(g);
    else if (m[2] === src && CARRIED.has(m[1] as string)) out.push(`${m[1]}:${to}:${m[3]}${m[4] ?? ''}`);
  }
  return [...new Set(out)];
}
