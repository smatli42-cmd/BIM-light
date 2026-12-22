// Rozklad vzorce na štítky měr a ostatní text (maketa: „výška“ - „deska“ jako štítky) a našeptávání jména pod
// kurzorem. Jen text – správnost vzorce hlídá jádro (pathProblem).
export interface FormulaToken {
  readonly text: string;
  readonly kind: 'key' | 'bad' | 'text';
}

const NAME = /[\p{L}_][\p{L}\p{N}_]*/gu;

/** Úseky vzorce: známé míry a vztahy = štítek, chybný úsek podtržený, zbytek text. */
export function formulaTokens(
  text: string,
  keys: readonly string[],
  bad?: { readonly start: number; readonly end: number } | null,
): FormulaToken[] {
  const out: FormulaToken[] = [];
  let at = 0;
  const push = (t: string, kind: FormulaToken['kind']) => void (t && out.push({ text: t, kind }));
  for (const m of text.matchAll(NAME)) {
    const isBad = !!bad && bad.end - bad.start < text.length && m.index >= bad.start && m.index < bad.end;
    if (!isBad && !keys.includes(m[0])) continue;
    push(text.slice(at, m.index), 'text');
    push(m[0], isBad ? 'bad' : 'key');
    at = m.index + m[0].length;
  }
  push(text.slice(at), 'text');
  return out;
}

/** Rozepsané jméno před kurzorem („hloubka - 2*no|“ → „no“). */
export function wordAt(text: string, caret: number): { word: string; start: number } | null {
  const word = /[\p{L}_][\p{L}\p{N}_]*$/u.exec(text.slice(0, caret))?.[0];
  return word ? { word, start: caret - word.length } : null;
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Míry, které rozepsanému jménu odpovídají (bez ohledu na diakritiku); úplné jméno už nic nenabízí. */
export function suggestions(text: string, caret: number, keys: readonly string[]): string[] {
  const w = wordAt(text, caret);
  if (!w || keys.includes(w.word)) return [];
  const q = plain(w.word);
  return keys.filter((k) => plain(k).startsWith(q)).slice(0, 6);
}

/** Vloží jméno místo rozepsaného slova, jinak na kurzor. */
export function insertKey(text: string, caret: number, key: string, whole = false) {
  const w = whole ? null : wordAt(text, caret);
  const start = w?.start ?? caret;
  return { text: text.slice(0, start) + key + text.slice(caret), caret: start + key.length };
}
