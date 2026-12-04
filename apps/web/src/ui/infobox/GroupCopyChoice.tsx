// Volba kopie celých vybraných skupin v příkazech Kopie, Pole, Otočit, Zrcadlit (pravidla-interakce:
// Skupiny prvků 5): Propojená / Samostatná, výchozí = poslední použitá.
import { groupUi, selectedGroups } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';

export function GroupCopyChoice({ s }: { s: Session }) {
  if (!selectedGroups(s).length) return null;
  const ui = groupUi(s);
  const pick = (v: boolean) => {
    ui.linked = v;
    s.changed();
  };
  return (
    <>
      <p class="muted">Kopie skupiny</p>
      <div class="seg" role="radiogroup" aria-label="Kopie skupiny" data-testid="opt-group-copy">
        {([true, false] as const).map((v) => (
          <button
            key={String(v)}
            aria-pressed={ui.linked === v}
            data-testid={v ? 'opt-group-linked' : 'opt-group-independent'}
            onClick={() => pick(v)}
          >
            {v ? 'Propojená' : 'Samostatná'}
          </button>
        ))}
      </div>
    </>
  );
}
