// Pole míry (schválená maketa S1): jedno pole pro číslo, míru i vzorec. Míry jsou štítky, vpravo výsledek „= 380“
// a ▾ s rychlými volbami. Enter nebo odchod z pole zapíše vzorec příkazem itemTemplate.setFormula (jeden krok
// Zpět); chybný vzorec se nezapíše, zůstane v poli s hláškou a opravou, Esc ho vrátí.
import {
  formulaValue,
  namesFor,
  parsePath,
  pathProblem,
  type CustomTemplate,
  type FormulaProblem,
} from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import {
  liveDraft,
  setTemplateUi,
  storedFormula,
  templateEvaluation,
  templateUi,
} from '../../session/template-editor.ts';
import { setInsertTarget } from '../../session/template-insert.ts';
import { Icon } from '../icons/Icon.tsx';
import { formulaTokens, insertKey, suggestions } from './formula-tokens.ts';
import { paramText, shownValue } from './texts.ts';

export interface FieldProps {
  readonly s: Session;
  readonly t: CustomTemplate;
  readonly path: string;
  readonly testid: string;
  readonly label: string;
  /** Výsledek je ano / ne (podmínka), nebo kontrola (platí / neplatí). */
  readonly result?: 'yesNo' | 'check' | 'none';
  /** Tlačítko ▾ s rychlými volbami. */
  readonly menu?: ComponentChildren;
  /** Zalomí dlouhý vzorec na víc řádků (kontrola). */
  readonly wrap?: boolean;
}

function resultText(p: FieldProps, text: string): string | null {
  if (p.result === 'none') return null;
  const e = templateEvaluation(p.s, p.t);
  const v = formulaValue(text, e.values);
  if (v === null) return null;
  if (p.result === 'check') return v ? 'platí' : 'neplatí';
  return shownValue(v, p.result === 'yesNo');
}

/** Zápis vzorce; vrací chybu, když neprošel. */
export function writeFormula(
  s: Session,
  t: CustomTemplate,
  path: string,
  text: string,
): FormulaProblem | null {
  const formula = text.trim().replace(/^=\s*/, '');
  const problem = pathProblem(t, path, formula, s.model.profiles);
  if (problem) {
    setTemplateUi(s, t.id, { draft: { path, text, was: storedFormula(t, path) ?? '', problem } });
    return problem;
  }
  if (templateUi(t.id).draft?.path === path) setTemplateUi(s, t.id, { draft: null });
  const stored = storedFormula(t, path);
  if (stored !== null && stored !== formula) s.run('itemTemplate.setFormula', { id: t.id, path, formula });
  return null;
}

function Tokens({ text, keys, bad }: { text: string; keys: readonly string[]; bad?: FormulaProblem | null }) {
  return (
    <>
      {formulaTokens(text, keys, bad).map((x, i) =>
        x.kind === 'text' ? (
          x.text
        ) : (
          <i key={i} class={`tpl-ch${x.kind === 'bad' ? ' bad' : ''}`}>
            {x.text}
          </i>
        ),
      )}
    </>
  );
}

function Suggest(p: {
  t: CustomTemplate;
  s: Session;
  list: string[];
  at: number;
  pick: (k: string) => void;
}) {
  const values = templateEvaluation(p.s, p.t).values;
  return (
    <div class="tpl-sug" data-testid="tpl-suggest">
      {p.list.map((k, i) => {
        const m = p.t.params.find((x) => x.key === k);
        const v = values[k];
        return (
          <button
            key={k}
            type="button"
            class={i === p.at ? 'on' : ''}
            data-testid={`tpl-suggest-${k}`}
            onPointerDown={(e) => (e.preventDefault(), p.pick(k))}
          >
            <Icon name={m ? 'tpl-measure' : 'tpl-fx'} size={14} />
            <span>{k}</span>
            <small>{`${m?.label ?? 'vztah'} · ${m ? paramText(m, v) : (shownValue(v ?? null) ?? '')}`}</small>
          </button>
        );
      })}
    </div>
  );
}

/** Rozepsané pole: text, kurzor a našeptávání. */
function useEdit(p: FieldProps, stored: string) {
  const input = useRef<HTMLInputElement>(null);
  const draft = liveDraft(p.t);
  const mine = draft?.path === p.path ? draft : null;
  const [text, setText] = useState<string | null>(null);
  const [caret, setCaret] = useState(0);
  const now = text ?? mine?.text ?? stored;
  const at = parsePath(p.t, p.path) ?? undefined;
  const keys = namesFor(p.t, at);
  const put = (r: { text: string; caret: number }) => {
    setText(r.text);
    setCaret(r.caret);
    queueMicrotask(() => {
      input.current?.focus();
      input.current?.setSelectionRange(r.caret, r.caret);
    });
  };
  // Příkaz pole změnil (Zpět, nabídka) – rozepsaný text už neplatí.
  // Před vykreslením, ne až po něm: číslo napsané hned po otevření pole by efekt přepsal původním.
  useLayoutEffect(() => setText(null), [stored]);
  return { input, mine, text, setText, caret, setCaret, now, keys, put };
}

type Edit = ReturnType<typeof useEdit>;

function useKeys(p: FieldProps, x: Edit, list: string[], pick: (k: string) => void) {
  const [sel, setSel] = useState(0);
  const cancel = () => {
    x.setText(null);
    if (x.mine) setTemplateUi(p.s, p.t.id, { draft: null });
  };
  const commit = () => {
    if (x.text === null && !x.mine) return;
    if (!writeFormula(p.s, p.t, p.path, x.now)) x.setText(null);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (list.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setSel((sel + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length);
    } else if (list.length && (e.key === 'Tab' || e.key === 'Enter')) {
      pick(list[Math.min(sel, list.length - 1)] ?? '');
    } else if (e.key === 'Enter') commit();
    else if (e.key === 'Escape') cancel();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return { sel: Math.min(sel, Math.max(0, list.length - 1)), onKeyDown, commit };
}

function Message({ p, x }: { p: FieldProps; x: Edit }) {
  const fix = x.mine?.problem.fix;
  if (!x.mine) return null;
  return (
    <p class="tpl-msg err" role="alert" data-testid="tpl-error">
      {`${x.mine.problem.message} `}
      {fix && (
        <button
          type="button"
          class="btn-link"
          data-testid="tpl-fix"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => (x.setText(null), writeFormula(p.s, p.t, p.path, fix.formula))}
        >
          {`Opravit na ${fix.name}`}
        </button>
      )}
    </p>
  );
}

/** Pole s kurzorem přijímá míry vložené klikem (kóta v kresbě, nabídka ▾). */
function useInsertTarget(focus: boolean, x: ReturnType<typeof useEdit>) {
  const latest = useRef(x);
  latest.current = x;
  useEffect(() => {
    if (!focus) return;
    return setInsertTarget((k) => {
      const c = latest.current;
      c.put(insertKey(c.now, c.input.current?.selectionStart ?? c.now.length, k, true));
    });
  }, [focus]);
}

export function FormulaField(p: FieldProps) {
  const stored = storedFormula(p.t, p.path) ?? '';
  const x = useEdit(p, stored);
  const [focus, setFocus] = useState(false);
  const [scroll, setScroll] = useState(0);
  const list = focus && x.text !== null ? suggestions(x.now, x.caret, x.keys) : [];
  const pick = (k: string) => k && x.put(insertKey(x.now, x.caret, k));
  const keys = useKeys(p, x, list, pick);
  useInsertTarget(focus, x);
  const track = (e: Event) => {
    const el = e.currentTarget as HTMLInputElement;
    x.setCaret(el.selectionStart ?? el.value.length);
    setScroll(el.scrollLeft);
  };
  const error = x.mine?.problem;
  const value = error ? null : resultText(p, x.now);
  const look = `${focus ? ' on' : ''}${error ? ' err' : ''}${p.wrap && !focus ? ' wrap' : ''}`;
  return (
    <>
      <span class={`tpl-mf${look}`} data-testid={`${p.testid}-box`}>
        <span class="tpl-mfc">
          <span class={focus ? 'tpl-lay edit' : 'tpl-lay'} style={{ transform: `translateX(${-scroll}px)` }}>
            <Tokens text={x.now} keys={x.keys} bad={error ?? null} />
          </span>
          <input
            ref={x.input}
            data-testid={p.testid}
            aria-label={p.label}
            aria-invalid={!!error}
            autocomplete="off"
            spellcheck={false}
            value={x.now}
            onInput={(e) => (x.setText(e.currentTarget.value), track(e))}
            onSelect={track}
            onScroll={(e) => setScroll(e.currentTarget.scrollLeft)}
            onFocus={() => setFocus(true)}
            onBlur={() => (setFocus(false), setScroll(0), keys.commit())}
            onKeyDown={keys.onKeyDown}
          />
        </span>
        {value !== null && value !== x.now && <em data-testid={`${p.testid}-value`}>= {value}</em>}
        {p.menu}
      </span>
      {list.length > 0 && <Suggest s={p.s} t={p.t} list={list} at={keys.sel} pick={pick} />}
      <Message p={p} x={x} />
    </>
  );
}
