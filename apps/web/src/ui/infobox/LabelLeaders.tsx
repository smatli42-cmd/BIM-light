// Odkazové čáry vybrané popisky (připomínka uživatele 2026-12-26, bod 10): přidat další, odebrat poslední; hroty se
// pak táhnou úchyty v kresbě. Příkazy draft.addLeader a draft.removeLeader.
import type { DraftItem } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function LabelLeaders({ s, d }: { s: Session; d: DraftItem }) {
  if (d.shape.kind !== 'label' || d.shape.link || d.locked) return null;
  const count = 1 + (d.shape.tips?.length ?? 0);
  return (
    <div class="ib-buttons">
      <button
        data-testid="label-leader-add"
        title="Druhá i další čára od stejného textu; hrot pak přetáhni úchytem na místo"
        onClick={() => s.run('draft.addLeader', { draftId: d.id })}
      >
        Přidat odkazovou čáru
      </button>
      {count > 1 && (
        <button
          data-testid="label-leader-remove"
          title="Odebere naposledy přidanou čáru"
          onClick={() => s.run('draft.removeLeader', { draftId: d.id })}
        >
          Odebrat čáru ({count})
        </button>
      )}
    </div>
  );
}
