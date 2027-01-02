// Pozorovatel editoru: rozhraní se dozví o každém spuštění dřív, než začne, a pozná, kdy skončilo (záznam kroků,
// docs/STAV-odolnost.md). Model ani výsledek nemění; bez pozorovatele editor nic nepočítá.
export type WatchKind = 'command' | 'query' | 'preview' | 'history';

/** Začátek běhu; vrácená funkce se zavolá po konci (`ok` = prošlo), undefined = běh nezajímá. */
export type EditorWatch = (kind: WatchKind, name: string) => ((ok: boolean) => void) | undefined;

/** Záznam je vedlejší: jeho chyba nesmí zrušit příkaz ani jeho výsledek (základ 35). */
export function quietly<T>(fn: () => T): T | undefined {
  try {
    return fn();
  } catch {
    return undefined;
  }
}

export function watched<T>(
  watch: EditorWatch | undefined,
  kind: WatchKind,
  name: string,
  run: () => T,
  passed: (r: T) => boolean,
): T {
  const end = quietly(() => watch?.(kind, name));
  if (!end) return run();
  let ok = false;
  try {
    const r = run();
    ok = passed(r);
    return r;
  } finally {
    quietly(() => end(ok));
  }
}
