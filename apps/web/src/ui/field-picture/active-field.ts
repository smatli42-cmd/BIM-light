// Které pole panelu je právě „aktivní“ (maketa panelu trámů, pravidla 1, 2 a 12): pole s textovým kurzorem drží,
// dokud ho uživatel neopustí; jinak pole pod myší; jinak pole, na kterém je klávesnice (Tab). Řádek pole
// nese data-k (klíče měr na obrázku), data-v (pohled náhledu) a nápovědu. Obecné, bez závislosti na prvku.

/** Věta do stavového řádku: název pole a co dělá. */
export type FieldHint = readonly [title: string, text: string];

export interface FieldInfo {
  /** Klíče měr a hran, které se na obrázku zvýrazní (data-d). */
  readonly keys: readonly string[];
  /** Pohled náhledu, na který se obrázek přepne; null = zůstane zvolený. */
  readonly view: string | null;
  readonly hint: FieldHint | null;
}

export interface FieldSources<T> {
  /** Pole s textovým kurzorem. */
  readonly typing: T | null;
  readonly hover: T | null;
  /** Prvek s fokusem z klávesnice (tlačítko, seznam). */
  readonly keyboard: T | null;
}

export const pickActive = <T>(s: FieldSources<T>): T | null => s.typing ?? s.hover ?? s.keyboard;

/** Popis pole z jeho řádku; `help` = věty podle klíčů (celých, jinak prvního), řádek je může přepsat (data-hint-title, data-hint). */
export function fieldInfo(
  data: Readonly<Record<string, string | undefined>>,
  help: Readonly<Record<string, FieldHint>>,
): FieldInfo {
  const k = data['k'] ?? '';
  const own: FieldHint | null = data['hint'] ? [data['hintTitle'] ?? '', data['hint']] : null;
  return {
    keys: k.split(' ').filter(Boolean),
    view: data['v'] ?? null,
    hint: own ?? help[k] ?? help[k.split(' ')[0] ?? ''] ?? null,
  };
}

const SELECTOR = '[data-k], [data-v], [data-hint]';
const row = (t: EventTarget | null): HTMLElement | null =>
  t instanceof Element ? t.closest<HTMLElement>(SELECTOR) : null;
const isTyping = (t: EventTarget | null): boolean =>
  t instanceof HTMLInputElement && t.type !== 'checkbox' && t.type !== 'radio';

/**
 * Sleduje myš a fokus uvnitř `root` a hlásí aktivní řádek; označí ho atributem data-on (oranžová značka
 * vlevo). Vrací úklid.
 */
export function watchFields(root: HTMLElement, onChange: (el: HTMLElement | null) => void): () => void {
  let src: FieldSources<HTMLElement> = { typing: null, hover: null, keyboard: null };
  let now: HTMLElement | null = null;
  const set = (p: Partial<FieldSources<HTMLElement>>) => {
    src = { ...src, ...p };
    const next = pickActive(src);
    if (next === now) return;
    now?.removeAttribute('data-on');
    next?.setAttribute('data-on', '');
    onChange((now = next));
  };
  const over = (e: Event) => set({ hover: row(e.target) });
  const leave = () => set({ hover: null });
  const focus = (e: Event) => {
    const el = row(e.target);
    if (isTyping(e.target)) return set({ typing: el, keyboard: null });
    const keyed = e.target instanceof Element && e.target.matches(':focus-visible');
    set({ typing: null, keyboard: keyed ? el : null });
  };
  const blur = () => set({ typing: null, keyboard: null });
  // Řádek, který zmizel (sbalená sekce, jiný výběr), blur neohlásí.
  const gone = new MutationObserver(() => {
    const alive = (el: HTMLElement | null) => (el?.isConnected ? el : null);
    set({ typing: alive(src.typing), hover: alive(src.hover), keyboard: alive(src.keyboard) });
  });
  gone.observe(root, { childList: true, subtree: true });
  root.addEventListener('pointerover', over);
  root.addEventListener('pointerleave', leave);
  root.addEventListener('focusin', focus);
  root.addEventListener('focusout', blur);
  return () => {
    gone.disconnect();
    root.removeEventListener('pointerover', over);
    root.removeEventListener('pointerleave', leave);
    root.removeEventListener('focusin', focus);
    root.removeEventListener('focusout', blur);
    onChange(null);
  };
}
