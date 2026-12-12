// Nabídka měřítek v ovládání pohledu a ve stylu (připomínka uživatele 2026-12-12): obvyklá měřítka
// 1:1 … 1:500 a vlastní 1 : N (celé číslo). Tabulka per (pens.ts) má sloupce jen pro DEFAULT_SCALES;
// jiné měřítko bere nejbližší sloupec (scaleColumn).

/** Obvyklá měřítka v nabídce (jmenovatelé). */
export const SCALE_CHOICES: readonly number[] = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];

/** Nejvyšší vlastní jmenovatel (1 : 10 000 – situace). */
export const MAX_SCALE = 10000;

/** Nabídka měřítek: obvyklá + právě nastavené (vlastní), seřazená. */
export function scaleChoices(current: number): number[] {
  return [...new Set([...SCALE_CHOICES, current])].sort((a, b) => a - b);
}

/** Vlastní měřítko z textu („25“, „1:25“, „1 : 25“) → jmenovatel; null = neplatné (ne celé číslo 1 … 10 000). */
export function parseScale(text: string): number | null {
  const m = /^\s*(?:1\s*:\s*)?(\d+)\s*$/.exec(text);
  const n = m ? Number(m[1]) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= MAX_SCALE ? n : null;
}
