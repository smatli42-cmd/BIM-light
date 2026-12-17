// Nabídka (revize rozhraní R1, návrh 5.2): řádek = ikona · text · zkratka · › (podnabídka), oddělovače
// a malé nadpisy skupin. Stejná podoba pro Soubor, Nastavení, Nábytek, Zobrazení ⋯ i oko vrstvy.
import type { ComponentChildren } from 'preact';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

export function MenuItem(p: {
  label: ComponentChildren;
  testid?: string;
  /** Klíč položky pro testy a AI (data-key). */
  dataKey?: string;
  icon?: IconName | ComponentChildren;
  shortcut?: string | undefined;
  sub?: boolean;
  title?: string | undefined;
  disabled?: boolean;
  /** Zaškrtávací položka (aria-checked) – ✓ místo ikony, když ikonu nemá. */
  checked?: boolean | undefined;
  /** Přepínač, který v nabídce zůstává menuitem (aria-pressed; zapnutý = barva akcentu a podklad). */
  pressed?: boolean | undefined;
  role?: 'menuitem' | 'menuitemradio' | 'menuitemcheckbox';
  class?: string;
  onClick: (e: MouseEvent) => void;
}) {
  const ic = typeof p.icon === 'string' ? <Icon name={p.icon as IconName} size={16} /> : p.icon;
  const role = p.role ?? (p.checked === undefined ? 'menuitem' : 'menuitemcheckbox');
  return (
    <button
      type="button"
      role={role}
      class={`menu-item${p.class ? ` ${p.class}` : ''}`}
      data-testid={p.testid}
      data-key={p.dataKey}
      title={p.title}
      disabled={p.disabled}
      aria-checked={p.checked}
      aria-pressed={p.pressed}
      onClick={p.onClick}
    >
      <span class="menu-ic">{ic ?? (p.checked ? '✓' : null)}</span>
      <span class="menu-text">{p.label}</span>
      <span class="menu-key">{p.shortcut}</span>
      <span class="menu-sub">{p.sub ? '›' : ''}</span>
    </button>
  );
}

export function MenuSep() {
  return <div class="menu-sep" role="separator" />;
}

export function MenuHead({ children }: { children: ComponentChildren }) {
  return <div class="menu-head">{children}</div>;
}
