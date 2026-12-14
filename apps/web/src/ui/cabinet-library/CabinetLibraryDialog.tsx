// Okno Moje skříně… (docs/STAV-nabytek-knihovna.md SK 6): správa vlastní knihovny skříní – přejmenovat,
// přesunout do jiné sady, smazat (s potvrzením), uložit celou knihovnu nebo sadu do souboru a nahrát ze
// souboru (záloha, jiný počítač). Poškozený soubor se ukáže s důvodem a jde jen smazat (základ 35).
import { NO_SET_NAME, type CabinetEntry } from '@bim-light/core';
import { useState } from 'preact/hooks';
import {
  exportCabinetLibrary,
  importCabinetLibrary,
  removeLibraryEntry,
  renameLibraryEntry,
} from '../../session/cabinet-library.ts';
import type { Session } from '../../session/session.ts';
import { TemplateDialog } from '../templates/TemplateDialog.tsx';
import { bySet } from './MyCabinets.tsx';
import { useCabinetLibrary } from './use-library.ts';

function Edit({ s, e, done }: { s: Session; e: CabinetEntry; done: () => void }) {
  const [name, setName] = useState(e.name);
  const [set, setSet] = useState(e.set);
  const ok = () => void renameLibraryEntry(s, e.id, name, set).then(done);
  const keys = (k: KeyboardEvent) => {
    if (k.key === 'Enter' && name.trim()) ok();
    if (k.key !== 'Escape') return;
    k.stopPropagation();
    done();
  };
  return (
    <span class="save-type">
      <input
        data-testid="my-cabinet-rename"
        value={name}
        onInput={(x) => setName(x.currentTarget.value)}
        onKeyDown={keys}
      />
      <input
        data-testid="my-cabinet-move"
        value={set}
        placeholder={NO_SET_NAME}
        title="Sada (složka)"
        onInput={(x) => setSet(x.currentTarget.value)}
        onKeyDown={keys}
      />
      <button data-testid="my-cabinet-edit-ok" disabled={!name.trim()} onClick={ok}>
        OK
      </button>
    </span>
  );
}

function Row({ s, e }: { s: Session; e: CabinetEntry }) {
  const [editing, setEditing] = useState(false);
  const when = e.savedAt ? new Date(e.savedAt).toLocaleDateString('cs-CZ') : '';
  return (
    <li class="sample" data-testid="my-cabinet-row">
      <div>
        {editing ? <Edit s={s} e={e} done={() => setEditing(false)} /> : <strong>{e.name}</strong>}{' '}
        <span class="muted">
          verze {e.version}
          {when && ` · ${when}`}
        </span>
      </div>
      <div class="template-row-actions">
        {!editing && (
          <button data-testid="my-cabinet-edit" onClick={() => setEditing(true)}>
            Přejmenovat / sada
          </button>
        )}
        <button data-testid="my-cabinet-remove" onClick={() => void removeLibraryEntry(s, e.id, e.name)}>
          Smazat
        </button>
      </div>
    </li>
  );
}

export function CabinetLibraryDialog({ s, onClose }: { s: Session; onClose: () => void }) {
  const lib = useCabinetLibrary();
  const broken = lib.rows.flatMap((r) =>
    r.broken !== undefined
      ? [{ id: r.file, why: r.broken }]
      : lib.failed.has(r.id)
        ? [{ id: r.id, why: lib.failed.get(r.id) ?? '' }]
        : [],
  );
  return (
    <TemplateDialog
      title="Moje skříně"
      note="knihovna skříní v tomto prohlížeči"
      testid="my-cabinets-dialog"
      onClose={onClose}
    >
      {bySet(lib.entries.values()).map(([set, list]) => (
        <section key={set} data-testid="my-cabinets-set">
          <div class="find-head">
            <strong>{set || NO_SET_NAME}</strong>
            <button data-testid="my-cabinets-export-set" onClick={() => void exportCabinetLibrary(s, set)}>
              Uložit sadu do souboru…
            </button>
          </div>
          <ul class="samples">
            {list.map((e) => (
              <Row key={e.id} s={s} e={e} />
            ))}
          </ul>
        </section>
      ))}
      {broken.map((b) => (
        <p key={b.id} class="bad" data-testid="my-cabinet-broken">
          {b.id}: {b.why} <button onClick={() => void removeLibraryEntry(s, b.id, b.id)}>Smazat</button>
        </p>
      ))}
      <div class="dialog-buttons">
        <button data-testid="my-cabinets-import" onClick={() => void importCabinetLibrary(s)}>
          Nahrát ze souboru…
        </button>
        <button data-testid="my-cabinets-export" onClick={() => void exportCabinetLibrary(s)}>
          Uložit celou knihovnu do souboru…
        </button>
        <button onClick={onClose}>Zavřít</button>
      </div>
    </TemplateDialog>
  );
}
