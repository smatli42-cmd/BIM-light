// Hromadné změny vybraných pohledů (návrh šablon a pohledů 3.2): styl, měřítko, složka, Vrátit k stylu,
// zamknout / odemknout a přenést úpravy z vybraného pohledu (kapátko). Vše jedním příkazem = jeden krok Zpět.
import { DEFAULT_SCALES, orderedStyles, viewDiff, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

/** Styl a měřítko pro všechny vybrané pohledy (prázdná volba = beze změny). */
function BulkSelects({ s, many }: { s: Session; many: (p: Record<string, unknown>) => void }) {
  return (
    <>
      <select
        data-testid="bulk-style"
        value=""
        onChange={(e) => e.currentTarget.value && many({ styleId: e.currentTarget.value })}
      >
        <option value="">Styl…</option>
        {orderedStyles(s.model.display).map((st) => (
          <option key={st.id} value={st.id}>
            {st.name}
          </option>
        ))}
      </select>
      <select
        data-testid="bulk-scale"
        value=""
        onChange={(e) => e.currentTarget.value && many({ scale: Number(e.currentTarget.value) })}
      >
        <option value="">Měřítko…</option>
        {DEFAULT_SCALES.map((v) => (
          <option key={v} value={v}>
            1:{v}
          </option>
        ))}
      </select>
    </>
  );
}

export function ViewBulk({ s, ids, from }: { s: Session; ids: readonly Id[]; from: Id | null }) {
  const viewIds = [...ids];
  const many = (p: Record<string, unknown>) => s.run('view.setMany', { viewIds, ...p });
  const changed = viewIds.filter((id) => {
    const v = s.model.views[id];
    return v && (Object.keys(v.local).length > 0 || v.phaseFilterId !== null);
  });
  const lock = () => {
    if (
      changed.length &&
      !window.confirm(`${changed.length} pohledů má úpravy oproti stylu. Vrátit je k stylu a zamknout?`)
    )
      return;
    many({ reset: true, locked: true });
  };
  const fromView = from ? s.model.views[from] : undefined;
  const targets = viewIds.filter((id) => id !== from);
  const canCopy = fromView && targets.length > 0 && viewDiff(s.model.display, fromView).length > 0;
  return (
    <div class="view-bulk" data-testid="view-bulk">
      <span class="muted">Vybráno {ids.length}:</span>
      <BulkSelects s={s} many={many} />
      <input
        data-testid="bulk-folder"
        placeholder="Složka (Enter)"
        onKeyDown={(e) => e.key === 'Enter' && many({ folder: e.currentTarget.value })}
      />
      <button data-testid="bulk-reset" disabled={!changed.length} onClick={() => many({ reset: true })}>
        Vrátit k stylu
      </button>
      <button data-testid="bulk-lock" onClick={lock}>
        🔒 Zamknout
      </button>
      <button data-testid="bulk-unlock" onClick={() => many({ locked: false })}>
        Odemknout
      </button>
      {canCopy && (
        <button
          data-testid="bulk-copy"
          title="Zkopíruje všechny úpravy vybraného pohledu na zaškrtnuté pohledy (kapátko)"
          onClick={() => s.run('view.copyOverrides', { fromViewId: fromView.id, toViewIds: targets })}
        >
          Přenést úpravy z „{fromView.name}“
        </button>
      )}
    </div>
  );
}
