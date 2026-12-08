// Nabídka „Zobrazení ⋯“ spodní lišty (připomínka uživatele 2026-11-30: spodní lišta jen jeden řádek,
// Rozhodl Code v docs/STAV-rozhodnuti.md): méně používané volby zobrazení s popisky (přepínače, přepisy,
// konstrukční zobrazení, fáze, šrafy, rovina řezu) a nahoře položky lišty, které se do úzkého okna nevešly.
// Obsah je pořád v dokumentu (skrytý), aby každá volba existovala jen jednou; výběr položky nabídku zavře.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

/** Přepínač nebo povel s ikonou a popiskem (dřív samostatná ikona v liště). */
export interface MoreToggle {
  readonly label: string;
  readonly icon: IconName;
  readonly testid: string;
  readonly pressed?: boolean;
  readonly shortcut?: string;
  readonly description?: string;
  readonly onPick: () => void;
}

/** Řádek s popiskem a ovládacím prvkem (rozbalovací volba, číselné pole, skupina ikon). */
export interface MoreRow {
  readonly id: string;
  readonly label: string;
  readonly node: ComponentChildren;
}

function Row({ r }: { r: MoreRow }) {
  return (
    <div class="more-row" data-testid={`more-row-${r.id}`}>
      {r.label && <span class="more-label">{r.label}</span>}
      <span class="more-ctl">{r.node}</span>
    </div>
  );
}

function ToggleItem({ t }: { t: MoreToggle }) {
  return (
    <button
      role="menuitem"
      data-testid={t.testid}
      aria-pressed={t.pressed}
      title={t.description}
      class={t.pressed ? 'on' : ''}
      onClick={t.onPick}
    >
      <span class="check-mark">{t.pressed ? '✓' : ''}</span>
      <Icon name={t.icon} size={16} />
      <span class="more-text">{t.label}</span>
      {t.shortcut && <span class="muted">{t.shortcut}</span>}
    </button>
  );
}

export function MoreMenu(p: {
  toggles: readonly MoreToggle[];
  rows: readonly MoreRow[];
  overflow: readonly MoreRow[];
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
  // Výběr položky (i ve vnořené nabídce) nabídku zavře; číselná pole ne.
  const pick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('[role="menuitem"]')) setOpen(false);
  };
  const n = p.overflow.length;
  return (
    <span class="bar-menu more-menu" ref={box}>
      <button
        class="bar-btn"
        data-testid="view-more"
        aria-expanded={open}
        title="Další volby zobrazení okna a položky lišty, které se nevešly"
        onClick={() => setOpen(!open)}
      >
        <span>Zobrazení</span>
        <span class="muted">⋯{n > 0 ? ` +${n}` : ''}</span>
      </button>
      <div class="bar-pop more-pop" role="menu" data-testid="view-more-menu" hidden={!open} onClick={pick}>
        {n > 0 && (
          <div class="bar-sec more-overflow">
            {p.overflow.map((r) => (
              <Row key={r.id} r={r} />
            ))}
          </div>
        )}
        <div class="bar-sec more-toggles">
          {p.toggles.map((t) => (
            <ToggleItem key={t.testid} t={t} />
          ))}
        </div>
        <div class="bar-sec">
          {p.rows.map((r) => (
            <Row key={r.id} r={r} />
          ))}
        </div>
      </div>
    </span>
  );
}
