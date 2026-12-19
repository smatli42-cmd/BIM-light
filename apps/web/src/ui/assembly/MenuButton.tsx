// Tlačítko s nabídkou na levý klik (pokyn uživatele: volby nabídkou na levý klik) pro info box sestavy.
import { useState } from 'preact/hooks';

export type MenuItem = readonly [key: string, label: string, run: () => void];

export function MenuButton(p: { label: string; testid: string; title?: string; items: readonly MenuItem[] }) {
  const [open, setOpen] = useState(false);
  if (!p.items.length) return null;
  return (
    <span class="cab-add-menu">
      <button
        type="button"
        data-testid={p.testid}
        title={p.title}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {p.label} ▾
      </button>
      {open && (
        <div role="menu" class="cab-menu" data-testid={`${p.testid}-menu`}>
          {p.items.map(([key, label, run]) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              data-testid={`${p.testid}-${key}`}
              onClick={() => {
                setOpen(false);
                run();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
