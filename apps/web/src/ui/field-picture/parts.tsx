// Díly panelu s obrázkem (maketa panelu trámů, varianta A): řádek pole, údaj, sekce se souhrnem, přepínač,
// pruh pod hlavou, tlačítka. Řádek nese klíče měr (k), pohled náhledu (v); zvýraznění řeší FieldScope.
import type { ComponentChildren } from 'preact';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

/** Čemu na obrázku pole odpovídá: klíče měr (data-d) a pohled náhledu. */
export interface FieldRef {
  readonly k?: string;
  readonly v?: string;
}
const ref = (p: FieldRef) => ({ 'data-k': p.k, 'data-v': p.v });

/** Řádek: popisek vlevo, pole vpravo; `box` = pole je tlačítko s nabídkou (ne popisek <label>). */
export function Row(p: FieldRef & { label: string; box?: boolean; children: ComponentChildren }) {
  const Tag = p.box ? 'div' : 'label';
  return (
    <Tag class="fp-row" {...ref(p)}>
      <span>{p.label}</span>
      {p.children}
    </Tag>
  );
}

/** Popisek nad polem (velké tlačítko, přepínač, souřadnice konce). */
export function Stack(
  p: FieldRef & { label: ComponentChildren; strong?: boolean; children: ComponentChildren },
) {
  return (
    <div class="fp-stack" {...ref(p)}>
      {p.strong ? <b>{p.label}</b> : <span>{p.label}</span>}
      {p.children}
    </div>
  );
}

/** Údaj jen ke čtení. */
export function Value(p: FieldRef & { label: string; testid?: string; children: ComponentChildren }) {
  return (
    <div class="fp-value" {...ref(p)}>
      <span>{p.label}</span>
      <b data-testid={p.testid}>{p.children}</b>
    </div>
  );
}

export const Sub = ({ children }: { children: ComponentChildren }) => <div class="fp-sub">{children}</div>;

export type Option = readonly [value: string, label: string];

/** Rozbalovací pole; '' v `value` = vybrané prvky mají různé hodnoty. */
export function Pick(p: {
  testid: string;
  value: string;
  options: readonly Option[];
  mixed?: boolean;
  onPick: (v: string) => void;
}) {
  return (
    <select
      class="fp-select"
      data-testid={p.testid}
      value={p.value}
      onChange={(e) =>
        e.currentTarget.value !== '' || !p.mixed ? p.onPick(e.currentTarget.value) : undefined
      }
    >
      {p.mixed && <option value="">— různé —</option>}
      {p.options.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  );
}

/** Přepínač přes celou šířku. */
export function Seg(p: {
  /** Popis pro čtečku. */
  label: string;
  options: readonly Option[];
  value: string;
  testid: string;
  onPick: (v: string) => void;
}) {
  return (
    <span class="fp-seg full" role="group" aria-label={p.label} data-testid={p.testid}>
      {p.options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          class="fp-seg-b"
          aria-pressed={v === p.value}
          data-testid={`${p.testid}-${v || 'auto'}`}
          onClick={() => p.onPick(v)}
        >
          {label}
        </button>
      ))}
    </span>
  );
}

/** Tlačítko; `kind`: wide = přes celou šířku, main = hlavní akce, danger = mazání, apart = zkratka vpravo. */
export function Btn(
  p: FieldRef & {
    testid: string;
    kind?: string;
    title?: string | undefined;
    disabled?: boolean;
    onClick: () => void;
    children: ComponentChildren;
  },
) {
  return (
    <button
      type="button"
      class={`fp-btn ${p.kind ?? ''}`}
      data-testid={p.testid}
      title={p.title}
      disabled={p.disabled}
      onClick={p.onClick}
      {...ref(p)}
    >
      {p.children}
    </button>
  );
}

/** Odkaz do jiného okna („Upravit typ v editoru typů…“). */
export function LinkBtn(p: {
  testid: string;
  icon?: IconName;
  onClick: () => void;
  children: ComponentChildren;
}) {
  return (
    <button type="button" class="fp-link" data-testid={p.testid} onClick={p.onClick}>
      {p.icon && <Icon name={p.icon} size={15} />}
      {p.children}
    </button>
  );
}

/** Pruh pod hlavou: ikona, text, akce v řádku nebo pod ním. */
export function Strip(p: {
  icon: IconName;
  kind?: 'lock' | 'warn';
  testid: string;
  action?: ComponentChildren;
  actions?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <div class={`fp-strip ${p.kind ?? ''}`} data-testid={p.testid}>
      <Icon name={p.icon} size={16} />
      <span>{p.children}</span>
      {p.action}
      {p.actions && <div class="fp-strip-acts">{p.actions}</div>}
    </div>
  );
}

/** Sekce: řádek s ikonou, názvem a souhrnem hodnot; klik ji otevře nebo sbalí. */
export function Fold(p: {
  id: string;
  icon: IconName;
  title: string;
  sum: string;
  open: boolean;
  onToggle: () => void;
  children: ComponentChildren;
}) {
  return (
    <div class="fp-fold" data-testid={`fp-sec-${p.id}`}>
      <button
        type="button"
        class="fp-fold-head"
        aria-expanded={p.open}
        data-testid={`fp-sec-${p.id}-head`}
        onClick={p.onToggle}
      >
        <Icon name={p.icon} size={22} />
        <span>
          <b>{p.title}</b>
          <small data-testid={`fp-sec-${p.id}-sum`} title={p.sum}>
            {p.sum}
          </small>
        </span>
        <Icon name={p.open ? 'chevron-down' : 'chevron-right'} size={14} />
      </button>
      {p.open && <div class="fp-fold-body">{p.children}</div>}
    </div>
  );
}
