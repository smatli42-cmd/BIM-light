// Okno názvu nové skupiny (Seskupit, Ctrl+G) a lišta režimu Upravit skupinu (Hotovo / Zrušit, přidat /
// odebrat prvek) – pravidla-interakce: Skupiny prvků 2, 6.
import { useState } from 'preact/hooks';
import { confirmGroup, editMembers, finishEdit, groupUi } from '../session/groups.ts';
import type { Session } from '../session/session.ts';
import { IconButton } from './icons/Icon.tsx';
import { flag } from '../flags.ts';
import '../styles/groups.css';

function NameDialog({ s, initial, mark }: { s: Session; initial: string; mark?: string | undefined }) {
  const [name, setName] = useState(initial);
  const cancel = () => {
    groupUi(s).dialog = null;
    s.changed();
  };
  const ok = () => name.trim() && confirmGroup(s, name.trim());
  return (
    <div class="dialog-back" onMouseDown={(e) => e.stopPropagation()}>
      <div
        class="dialog panel"
        role="dialog"
        aria-label="Seskupit"
        data-testid="group-dialog"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') ok();
          if (e.key === 'Escape') cancel();
        }}
      >
        <div class="content-head">
          <h2 class="content-title">Seskupit</h2>
          <IconButton icon="close" label="Zavřít" onClick={cancel} />
        </div>
        {mark && (
          <p class="muted" data-testid="group-dialog-assembly">
            Vznikne sestava nábytku {mark}
          </p>
        )}
        <label>
          {mark ? 'Název sestavy' : 'Název skupiny'}
          <input
            autoFocus
            data-testid="group-dialog-name"
            value={name}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </label>
        <div class="row">
          <button data-testid="group-dialog-ok" onClick={ok}>
            Seskupit
          </button>
          <button onClick={cancel}>Zrušit</button>
        </div>
      </div>
    </div>
  );
}

function EditBar({ s }: { s: Session }) {
  const e = groupUi(s).edit;
  const g = e && s.model.groups[e.groupId];
  if (!e) return null;
  const name = g ? (s.model.groupTypes[g.typeId]?.name ?? '') : '';
  return (
    <div class="group-edit-bar panel" data-testid="group-edit-bar" onMouseDown={(ev) => ev.stopPropagation()}>
      <b>Upravit skupinu {name}</b>
      <button data-testid="group-edit-add" onClick={() => editMembers(s, true)}>
        Přidat vybrané
      </button>
      <button data-testid="group-edit-remove" onClick={() => editMembers(s, false)}>
        Odebrat vybrané
      </button>
      <button data-testid="group-edit-done" onClick={() => finishEdit(s, true)}>
        Hotovo
      </button>
      <button data-testid="group-edit-cancel" onClick={() => finishEdit(s, false)}>
        Zrušit
      </button>
    </div>
  );
}

export function GroupDialogs({ s }: { s: Session }) {
  const d = groupUi(s).dialog;
  return (
    <>
      {d && <NameDialog key={d.ids.join()} s={s} initial={d.name} mark={d.assembly?.mark} />}
      {!flag('menu-skupiny') && <EditBar s={s} />}
    </>
  );
}
