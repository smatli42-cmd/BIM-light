// Výpočet v poli typu number (návrhy 12-30 A9). Prohlížeč do něj * / a závorky nepustí a „1200+300“ nepřečte, proto
// se pole na dobu výpočtu přepne na text. Enter nebo odchod z pole výraz spočítá, vrátí typ number a panel dostane
// hotové číslo stejnými událostmi jako dosud. Bez výpočtu se pole chová jako dřív (šipky, kolečko, meze).
import { calcNumber, MATH_CHARS } from '@bim-light/core';
import { refuseNumber } from '../ui/kit/typed-number.ts';

/** Přepnuté pole a hodnota, na kterou se vrátí, když výraz nejde spočítat. */
const before = new WeakMap<HTMLInputElement, string>();
/** Hodnota už předaná panelu: vlastní událost prohlížeče se stejnou hodnotou by zapsala podruhé. */
const told = new WeakMap<HTMLInputElement, string>();

/** Kurzor je po klávese Home na začátku: jeho místo pole typu number neprozradí. */
const atStart = new WeakSet<HTMLInputElement>();

const asInput = (t: EventTarget | null) =>
  (t as HTMLInputElement | null)?.tagName === 'INPUT' ? (t as HTMLInputElement) : null;

const wholeSelected = (doc: Document, value: string) =>
  value !== '' && doc.getSelection()?.toString().replace(',', '.') === value;

/** Začíná psaním výpočet? Minus na začátku je jen záporné číslo. */
export function startsMath(value: string, typed: string): boolean {
  if (typed.length > 1)
    return MATH_CHARS.test(typed.trim().slice(1)) || (value !== '' && MATH_CHARS.test(typed));
  return typed === '(' || (value !== '' && MATH_CHARS.test(typed));
}

function toText(doc: Document, el: HTMLInputElement, typed: string) {
  const all = wholeSelected(doc, el.value);
  before.set(el, el.dataset['start'] ?? el.value);
  el.type = 'text';
  el.dataset['math'] = '';
  if (all) el.select();
  else {
    const at = atStart.has(el) ? 0 : el.value.length;
    el.setSelectionRange(at, at);
  }
  doc.execCommand('insertText', false, typed);
}

/** Vrátí pole na typ number; bez hodnoty nechá, co v něm je. */
function toNumber(el: HTMLInputElement, value?: string) {
  before.delete(el);
  delete el.dataset['math'];
  if (value !== undefined) el.value = value;
  el.type = 'number';
}

/** Vrátí poli původní číslo; pole, které čte každé písmeno, dostalo číslice před znaménkem, a musí ho dostat také. */
function putBack(el: HTMLInputElement, value: string) {
  toNumber(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Odeslaná hodnota je od teď ta, na kterou se pole vrací. */
function remember(el: HTMLInputElement) {
  if (el.dataset['start'] !== undefined) el.dataset['start'] = el.value;
}

/** Původní číslo: platná hodnota, kterou panel poli dal (kit/Input), jinak ta naposledy odeslaná. */
const original = (el: HTMLInputElement) => el.dataset['shown'] ?? before.get(el) ?? '';

/** Spočítá výraz a předá ho panelu, nebo pole vrátí na původní číslo a řekne proč (false). */
function settle(el: HTMLInputElement): boolean {
  const was = original(el);
  const text = el.value.trim();
  const v = calcNumber(text);
  if (text && !Number.isFinite(v)) {
    putBack(el, was);
    told.set(el, was);
    refuseNumber(`„${text}“ není číslo.`);
    return false;
  }
  const value = text ? String(v) : '';
  toNumber(el, value);
  for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
  told.set(el, value);
  remember(el);
  return true;
}

/** Home, Enter a Esc v poli s výpočtem. */
function pressed(e: KeyboardEvent, el: HTMLInputElement) {
  if (e.key === 'Home') atStart.add(el);
  else if (e.key.length > 1 && !/^(Shift|Alt|AltGraph)$/.test(e.key)) atStart.delete(el);
  if (!before.has(el)) return;
  // Odmítnutý výraz okno nepotvrdí: pole by mělo jiné číslo, než uživatel napsal.
  if (e.key === 'Enter' && !settle(el)) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  const text = el.value;
  // Esc hodnotu vrátí pole samo; pak se vrátí i jeho typ.
  if (e.key === 'Escape')
    setTimeout(() => {
      if (!before.has(el)) return;
      if (el.value === text) putBack(el, original(el));
      else toNumber(el);
    });
}

/** Hlídá výpočty v číselných polích (jednou při startu, před posluchači panelů). */
export function watchFieldMath(doc: Document) {
  const on = <E extends Event>(type: string, run: (e: E, el: HTMLInputElement) => void) =>
    doc.addEventListener(
      type,
      (e) => {
        const el = asInput(e.target);
        if (el && e.isTrusted) run(e as E, el);
      },
      true,
    );
  on('focusin', (_e, el) => {
    if (el.type === 'number') el.dataset['start'] = el.value;
  });
  on<InputEvent>('beforeinput', (e, el) => {
    if (el.type !== 'number' || !/^insert(Text|FromPaste)$/.test(e.inputType)) return;
    const typed = e.data ?? e.dataTransfer?.getData('text') ?? '';
    const value = wholeSelected(doc, el.value) && typed.length === 1 && typed !== '(' ? '' : el.value;
    if (typed === '-' && atStart.has(el)) return;
    if (el.validity.badInput || !startsMath(value, typed)) return;
    e.preventDefault();
    toText(doc, el, typed);
  });
  // Rozepsaný výraz panel nevidí: „1200+“ by si přečetl jako nulu.
  on('input', (e, el) => {
    told.delete(el);
    atStart.delete(el);
    if (before.has(el)) e.stopImmediatePropagation();
  });
  on('change', (e, el) => {
    const again = told.get(el) === el.value;
    if (!before.has(el) && !again) return void remember(el);
    e.stopImmediatePropagation();
    if (before.has(el)) settle(el);
  });
  on('keydown', pressed);
  on('pointerdown', (_e, el) => void atStart.delete(el));
  on('focusout', (_e, el) => {
    if (before.has(el)) settle(el);
    delete el.dataset['start'];
  });
}
