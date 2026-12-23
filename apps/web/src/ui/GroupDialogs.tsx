// Okno názvu nové skupiny (Seskupit, Ctrl+G) – pravidla-interakce: Skupiny prvků 2, 6.
import { useEffect, useRef, useState } from 'preact/hooks';
import { confirmGroup, groupUi } from '../session/groups.ts';
import type { Session } from '../session/session.ts';
import { IconButton } from './icons/Icon.tsx';
import '../styles/groups.css';

/** Věta pod nadpisem: vznikne nábytková sestava, nebo sestava půjde do skupiny celá (S2, 3.1). */
function Note({ mark, note }: { mark?: string | undefined; note?: string | undefined }) {
  if (!mark && !note) return null;
  return (
    <p class="muted" data-testid="group-dialog-assembly">
      {note ?? `Vznikne nábytková sestava ${mark}`}
    </p>
  );
}

function NameDialog(p: {
  s: Session;
  initial: string;
  mark?: string | undefined;
  note?: string | undefined;
}) {
  const { s, initial, mark } = p;
  const [name, setName] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  // Enter potvrdí jen z okna: pole musí mít zaostřeno (autoFocus po otevření z Ctrl+G nestačí vždy).
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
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
          // Enter na tlačítku stiskne to tlačítko (Zrušit), jinde okno potvrdí.
          if (e.key === 'Enter' && !(e.target as Element).closest('button')) ok();
          if (e.key === 'Escape') cancel();
        }}
      >
        <div class="content-head">
          <h2 class="content-title">Seskupit</h2>
          <IconButton icon="close" label="Zavřít" onClick={cancel} />
        </div>
        <Note mark={mark} note={p.note} />
        <label>
          {mark ? 'Název nábytkové sestavy' : 'Název skupiny'}
          <input
            ref={input}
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

export function GroupDialogs({ s }: { s: Session }) {
  const d = groupUi(s).dialog;
  return (
    <>{d && <NameDialog key={d.ids.join()} s={s} initial={d.name} mark={d.assembly?.mark} note={d.note} />}</>
  );
}
