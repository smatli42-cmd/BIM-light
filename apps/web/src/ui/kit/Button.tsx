// Tlačítko čtyř druhů (revize rozhraní R1, návrh 5.2): hlavní (plné, jedno na okno), běžné (obrys),
// nebezpečné (obrys v barvě chyby) a odkaz jen pro přechod jinam. Ikonové tlačítko je IconButton (.icon-btn).
// Vzhled v styles/kit.css; data-testid a obsluha kliku se předávají beze změny.
import type { ComponentChildren } from 'preact';

export type ButtonKind = 'primary' | 'normal' | 'danger' | 'link';

/** Třídy tlačítka daného druhu (i pro <a> nebo prvky, které Button nepoužijí). */
export function btnClass(kind: ButtonKind = 'normal', small = false): string {
  if (kind === 'link') return 'btn-link';
  const k = kind === 'primary' ? ' btn-primary' : kind === 'danger' ? ' btn-danger' : '';
  return `btn${k}${small ? ' btn-sm' : ''}`;
}

export function Button(p: {
  kind?: ButtonKind;
  small?: boolean;
  testid?: string | undefined;
  title?: string;
  disabled?: boolean;
  class?: string;
  onClick: (e: MouseEvent) => void;
  children: ComponentChildren;
}) {
  const extra = p.class ? ` ${p.class}` : '';
  return (
    <button
      type="button"
      class={`${btnClass(p.kind, p.small)}${extra}`}
      data-testid={p.testid}
      title={p.title}
      disabled={p.disabled}
      onClick={p.onClick}
    >
      {p.children}
    </button>
  );
}
