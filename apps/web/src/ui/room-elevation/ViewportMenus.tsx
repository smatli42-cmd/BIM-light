// Výběr pohledů výkresu obkladu (VO4, připomínka uživatele 2026-12-14): nabídka vybraného výřezu „Odebrat
// z výkresu“ (levý klik na nadpis pohledu, legendu nebo půdorys; Delete totéž) a v záhlaví okna „Skryté
// pohledy (N)“ s návratem jednotlivě nebo všech. Akce jsou v viewport-actions.ts (jeden příkaz = jeden Zpět).
import { useState } from 'preact/hooks';
import type { RoomElevation } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { clearViewport, hiddenOf, hideViewport, showViewport } from './viewport-actions.ts';

/** Nabídka u vybraného výřezu (jen aktivní okno). */
export function ViewportMenu({ s, id }: { s: Session; id: string }) {
  const sel = s.elevationEdit.viewport;
  if (!sel?.menu || sel.id !== id) return null;
  const close = () => {
    if (s.elevationEdit.viewport) delete s.elevationEdit.viewport.menu;
    s.changed();
  };
  return (
    <div
      class="part-menu"
      data-testid="elevation-viewport-menu"
      style={{ left: `${sel.menu.x}px`, top: `${sel.menu.y}px` }}
      onMouseLeave={close}
    >
      <button
        data-testid="viewport-menu-hide"
        title="Pohled zmizí jen z tohoto výkresu (model se nemění); vrátí ho záhlaví › Skryté pohledy (Delete)"
        onClick={() => hideViewport(s, id, sel.key)}
      >
        Odebrat z výkresu
      </button>
      <button
        data-testid="viewport-menu-close"
        onClick={() => {
          clearViewport(s);
          s.changed();
        }}
      >
        Zavřít
      </button>
    </div>
  );
}

/** „Skryté pohledy (N)“ v záhlaví okna: nabídka (levý klik) vrátí pohled jednotlivě nebo všechny. */
export function HiddenViews(p: { s: Session; e: RoomElevation; suffix: string }) {
  const [open, setOpen] = useState(false);
  const list = hiddenOf(p.s, p.e.id);
  const show = (key: string | null) => {
    setOpen(false);
    showViewport(p.s, p.e.id, key);
  };
  return (
    <span class="hidden-views">
      <button
        type="button"
        data-testid={`elevation-hidden${p.suffix}`}
        disabled={!list.length}
        title="Pohledy odebrané z tohoto výkresu (klik na nadpis pohledu › Odebrat z výkresu, nebo Delete)"
        onClick={() => setOpen(!open)}
      >
        Skryté pohledy ({list.length})
      </button>
      {open && list.length > 0 && (
        <div
          class="part-menu"
          data-testid={`elevation-hidden-menu${p.suffix}`}
          onMouseLeave={() => setOpen(false)}
        >
          {list.map((v) => (
            <button key={v.key} data-testid={`elevation-show-${v.label}`} onClick={() => show(v.key)}>
              Vrátit: {v.label}
            </button>
          ))}
          <button data-testid="elevation-show-all" onClick={() => show(null)}>
            Vrátit všechny
          </button>
        </div>
      )}
    </span>
  );
}
