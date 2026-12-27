// Kdy klávesa patří poli formuláře, a ne výkresu. V textovém a číselném poli zůstává i Ctrl+Z (vrací psaný
// text); zaškrtávátko, přepínač a rozbalovací výběr nic nevracejí, takže Ctrl+Z / Ctrl+Y z nich jde do programu;
// stejně z pole, jehož míru už Enter zapsal (kurzor v něm zůstává a Zpět má vrátit tu míru).

interface KeyLike {
  readonly target: unknown;
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

/** Pole, ve kterých Enter hodnotu zapsal a od té doby se nepsalo: nemají co vracet, Ctrl+Z patří programu. */
const written = new WeakSet<object>();

/** Hlídá psaní a Enter v polích (jednou při startu; `written`). Okna (dialogy) si Ctrl+Z nechají. */
export function watchFields(doc: Pick<Document, 'addEventListener'>) {
  doc.addEventListener('input', (e) => e.target && void written.delete(e.target), true);
  const enter = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (e.key === 'Enter' && t?.tagName === 'INPUT' && !t.closest('dialog, [role="dialog"]')) written.add(t);
  };
  doc.addEventListener('keydown', enter, true);
}

const FIELDS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
const TOGGLES = new Set(['checkbox', 'radio']);

/** Má si klávesu nechat pole, ve kterém je kurzor? */
export function fieldKeepsKey(e: KeyLike): boolean {
  const t = e.target as { tagName?: string; type?: string } | null;
  if (!t?.tagName || !FIELDS.has(t.tagName)) return false;
  const history = (e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key);
  const plain =
    t.tagName === 'SELECT' || (t.tagName === 'INPUT' && (TOGGLES.has(t.type ?? '') || written.has(t)));
  return !(history && plain);
}
