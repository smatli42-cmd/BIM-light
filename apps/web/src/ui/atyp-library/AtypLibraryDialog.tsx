// Okno Moje atypy (A5b 7): správa knihovny – přejmenovat, smazat (s potvrzením), uložit celou knihovnu do
// souboru a nahrát ze souboru (záloha, jiný počítač). Poškozený soubor se ukáže s důvodem a jde jen smazat
// (základ 35).
import { ATYP_KIND_NAMES, type AtypEntry } from '@bim-light/core';
import { useState } from 'preact/hooks';
import {
  exportAtypLibrary,
  importAtypLibrary,
  removeAtypEntry,
  renameAtypEntry,
} from '../../session/atyp-library.ts';
import type { Session } from '../../session/session.ts';
import { TemplateDialog } from '../templates/TemplateDialog.tsx';
import { entriesOf } from './MyAtyps.tsx';
import { useAtypLibrary } from './use-library.ts';

function Rename({ s, e, done }: { s: Session; e: AtypEntry; done: () => void }) {
  const [name, setName] = useState(e.name);
  const ok = () => void renameAtypEntry(s, e.id, name).then(done);
  const keys = (k: KeyboardEvent) => {
    if (k.key === 'Enter' && name.trim()) ok();
    if (k.key !== 'Escape') return;
    k.stopPropagation();
    done();
  };
  return (
    <span class="save-type">
      <input
        data-testid="my-atyp-rename"
        value={name}
        autoFocus
        onInput={(x) => setName(x.currentTarget.value)}
        onKeyDown={keys}
      />
      <button data-testid="my-atyp-rename-ok" disabled={!name.trim()} onClick={ok}>
        OK
      </button>
    </span>
  );
}

function Row({ s, e }: { s: Session; e: AtypEntry }) {
  const [editing, setEditing] = useState(false);
  const when = e.savedAt ? new Date(e.savedAt).toLocaleDateString('cs-CZ') : '';
  return (
    <li class="sample" data-testid="my-atyp-row">
      <div>
        {editing ? <Rename s={s} e={e} done={() => setEditing(false)} /> : <strong>{e.name}</strong>}{' '}
        <span class="muted">
          {ATYP_KIND_NAMES[e.kind]} · verze {e.version}
          {when && ` · ${when}`}
        </span>
      </div>
      <div class="template-row-actions">
        {!editing && (
          <button data-testid="my-atyp-edit" onClick={() => setEditing(true)}>
            Přejmenovat
          </button>
        )}
        <button data-testid="my-atyp-export" onClick={() => void exportAtypLibrary(s, e.id)}>
          Do souboru…
        </button>
        <button data-testid="my-atyp-remove" onClick={() => void removeAtypEntry(s, e.id, e.name)}>
          Smazat
        </button>
      </div>
    </li>
  );
}

export function AtypLibraryDialog({ s, onClose }: { s: Session; onClose: () => void }) {
  const lib = useAtypLibrary();
  const broken = lib.rows.flatMap((r) =>
    r.broken !== undefined
      ? [{ id: r.file, why: r.broken }]
      : lib.failed.has(r.id)
        ? [{ id: r.id, why: lib.failed.get(r.id) ?? '' }]
        : [],
  );
  return (
    <TemplateDialog
      title="Moje atypy"
      note="knihovna atypů a sestav v tomto prohlížeči"
      testid="my-atyps-dialog"
      onClose={onClose}
      footStart={
        <button data-testid="my-atyps-import" onClick={() => void importAtypLibrary(s)}>
          Nahrát ze souboru…
        </button>
      }
      footEnd={
        <>
          <button data-testid="my-atyps-export" onClick={() => void exportAtypLibrary(s)}>
            Uložit knihovnu do souboru…
          </button>
          <button onClick={onClose}>Zavřít</button>
        </>
      }
    >
      {!lib.entries.size && !broken.length && <p class="muted">Knihovna je prázdná.</p>}
      <ul class="samples">
        {entriesOf(lib.entries.values(), null).map((e) => (
          <Row key={e.id} s={s} e={e} />
        ))}
      </ul>
      {broken.map((b) => (
        <p key={b.id} class="bad" data-testid="my-atyp-broken">
          {b.id}: {b.why} <button onClick={() => void removeAtypEntry(s, b.id, b.id)}>Smazat</button>
        </p>
      ))}
    </TemplateDialog>
  );
}
