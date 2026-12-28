// Soubor › Šablony… (návrh šablon a pohledů 4.2): správa šablon v prohlížeči – nastavit výchozí, přejmenovat,
// smazat, stáhnout jako soubor .bimtpl a nahrát ze souboru (přenos mezi počítači a kolegy). Vestavěné šablony
// jdou jen nastavit jako výchozí a stáhnout. Poškozený soubor jde smazat.
import { useEffect, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import {
  defaultTemplateId,
  downloadTemplate,
  removeTemplate,
  renameTemplate,
  setDefaultTemplate,
  templateRows,
  uploadTemplate,
  type TemplateRow,
} from './actions.ts';
import { TemplateDialog } from './TemplateDialog.tsx';
import { Button } from '../kit/Button.tsx';

const when = (iso: string) =>
  iso ? new Date(iso).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '';

function Rename({ row, done }: { row: TemplateRow; done: (name: string | null) => void }) {
  return (
    <input
      data-testid="template-rename-input"
      defaultValue={row.name}
      ref={(el) => el?.focus()}
      onKeyDown={(e) => {
        // Zapisuje odchod z pole (jako přejmenování v Obsahu); Esc nejdřív vrátí název.
        if (e.key === 'Escape') {
          e.stopPropagation();
          e.currentTarget.value = row.name;
        }
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
      }}
      onBlur={(e) => done(e.currentTarget.value.trim() || null)}
    />
  );
}

function Row(p: { s: Session; row: TemplateRow; def: boolean; reload: () => void }) {
  const { s, row, reload } = p;
  const [renaming, setRenaming] = useState(false);
  const finish = (name: string | null) => {
    setRenaming(false);
    if (name && name !== row.name) void renameTemplate(s, row.id, name).then(reload);
  };
  const info = row.broken ?? (row.builtin ? 'vestavěná' : `verze ${row.version} · ${when(row.savedAt)}`);
  return (
    <li class="sample" data-testid="template-item">
      <div>
        {renaming ? <Rename row={row} done={finish} /> : <strong>{row.name}</strong>}{' '}
        <span class={row.broken ? 'bad' : 'muted'}>
          {p.def ? '★ výchozí · ' : ''}
          {info}
        </span>
        <p class="muted">{row.description}</p>
      </div>
      <div class="template-row-actions">
        {!row.broken && !p.def && (
          <button data-testid="template-set-default" onClick={() => (setDefaultTemplate(row.id), reload())}>
            Nastavit výchozí
          </button>
        )}
        {!row.broken && !row.builtin && (
          <button data-testid="template-rename" onClick={() => setRenaming(true)}>
            Přejmenovat
          </button>
        )}
        {!row.broken && (
          <button data-testid="template-download" onClick={() => void downloadTemplate(s, row.id)}>
            Stáhnout
          </button>
        )}
        {!row.builtin && (
          <button data-testid="template-remove" onClick={() => void removeTemplate(s, row).then(reload)}>
            Smazat
          </button>
        )}
      </div>
    </li>
  );
}

export function TemplatesDialog({ s, onClose }: { s: Session; onClose: () => void }) {
  const [rows, setRows] = useState<TemplateRow[] | null>(null);
  const [def, setDef] = useState(defaultTemplateId());
  const reload = () => void templateRows().then((r) => (setRows(r), setDef(defaultTemplateId())));
  useEffect(reload, []);
  return (
    <TemplateDialog
      title="Šablony projektu"
      note="jen v tomto prohlížeči – stáhněte si je jako zálohu"
      testid="templates-dialog"
      onClose={onClose}
      footEnd={
        <>
          <Button
            testid="template-upload"
            onClick={() => void uploadTemplate(s).then((ok) => ok && reload())}
          >
            Nahrát ze souboru…
          </Button>
          <Button onClick={onClose}>Zavřít</Button>
        </>
      }
    >
      {rows === null && <p class="muted">Načítám…</p>}
      <ul class="samples">
        {rows?.map((r) => (
          <Row key={r.id} s={s} row={r} def={r.id === def} reload={reload} />
        ))}
      </ul>
    </TemplateDialog>
  );
}
