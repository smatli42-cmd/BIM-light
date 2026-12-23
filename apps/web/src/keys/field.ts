// Kdy klávesa patří poli formuláře, a ne výkresu. V textovém a číselném poli zůstává i Ctrl+Z (vrací psaný
// text); zaškrtávátko, přepínač a rozbalovací výběr nic nevracejí, takže Ctrl+Z / Ctrl+Y z nich jde do programu.

interface KeyLike {
  readonly target: unknown;
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

const FIELDS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
const TOGGLES = new Set(['checkbox', 'radio']);

/** Má si klávesu nechat pole, ve kterém je kurzor? */
export function fieldKeepsKey(e: KeyLike): boolean {
  const t = e.target as { tagName?: string; type?: string } | null;
  if (!t?.tagName || !FIELDS.has(t.tagName)) return false;
  const history = (e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key);
  const plain = t.tagName === 'SELECT' || (t.tagName === 'INPUT' && TOGGLES.has(t.type ?? ''));
  return !(history && plain);
}
