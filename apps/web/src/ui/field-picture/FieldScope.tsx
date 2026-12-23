// Panel, ve kterém obrázek ukazuje právě to pole, na kterém je myš nebo kurzor (maketa panelu trámů, část 5):
// obal sleduje řádky polí (active-field.ts), náhled uvnitř si bere aktivní pole a rozepsané hodnoty odsud.
// Obecný díl: druh prvku dodá jen věty nápovědy a obrázky pohledů.
import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fieldInfo, watchFields, type FieldHint, type FieldInfo } from './active-field.ts';

/** Rozepsané (nepotvrzené) hodnoty polí podle jména pole – obrázek se podle nich překresluje. */
export type Drafts = Readonly<Record<string, number>>;

/** Odběr aktivního pole: při pohybu myši se překreslí jen náhled, ne celý panel. */
class ActiveField {
  now: FieldInfo | null = null;
  private readonly subs = new Set<() => void>();
  set(f: FieldInfo | null) {
    this.now = f;
    for (const fn of this.subs) fn();
  }
  subscribe(fn: () => void): () => void {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
}

interface Scope {
  readonly active: ActiveField;
  readonly setDraft: (name: string, v: number | null) => void;
}

const Context = createContext<Scope>({ active: new ActiveField(), setDraft: () => undefined });

export const useScope = (): Scope => useContext(Context);

/** Aktivní pole; komponenta se překreslí při jeho změně. */
export function useActiveField(): FieldInfo | null {
  const { active } = useScope();
  const [now, setNow] = useState(active.now);
  useEffect(() => active.subscribe(() => setNow(active.now)), [active]);
  return now;
}

/** Stav rozepsaných hodnot panelu: `drafts` pro obrázky, `setDraft` pro pole. */
export function useDrafts(): [Drafts, Scope['setDraft']] {
  const [drafts, setDrafts] = useState<Drafts>({});
  const setDraft = useMemo(
    () => (name: string, v: number | null) =>
      setDrafts((d) => {
        if (v === null && !(name in d)) return d;
        const { [name]: _old, ...rest } = d;
        return v === null ? rest : { ...rest, [name]: v };
      }),
    [],
  );
  return [drafts, setDraft];
}

export function FieldScope(p: {
  help: Readonly<Record<string, FieldHint>>;
  setDraft: Scope['setDraft'];
  /** Věta aktivního pole pro stavový řádek (null = žádné pole). */
  onHint: (h: FieldHint | null) => void;
  children: ComponentChildren;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useMemo(() => new ActiveField(), []);
  // Věty závisí na typu, který panel ukazuje (názvy a tloušťky vrstev): posluchač čte vždy ty poslední.
  const now = useRef(p);
  now.current = p;
  const scope = useMemo(() => ({ active, setDraft: p.setDraft }), [active, p.setDraft]);
  useEffect(() => {
    if (!ref.current) return;
    return watchFields(ref.current, (el) => {
      const info = el && fieldInfo(el.dataset, now.current.help);
      active.set(info);
      now.current.onHint(info?.hint ?? null);
    });
  }, []);
  return (
    <div class="fp-root" ref={ref}>
      <Context.Provider value={scope}>{p.children}</Context.Provider>
    </div>
  );
}
