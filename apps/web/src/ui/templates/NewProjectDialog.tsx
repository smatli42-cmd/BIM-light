// Soubor › Nový (návrh šablon a pohledů 4.2): výběr šablony – výchozí nahoře předvybraná, vestavěné a vlastní –,
// název projektu a náhled obsahu šablony. Nový projekt převezme styly, typy, podlaží a pohledy šablony.
import { useEffect, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { defaultTemplateId, newFromTemplate, templateRows, type TemplateRow } from './actions.ts';
import { TemplateDialog } from './TemplateDialog.tsx';
import { Button } from '../kit/Button.tsx';
import { TemplatePreview } from './TemplatePreview.tsx';

/** Výchozí šablona první, pak ostatní v pořadí seznamu; poškozené se nenabízejí. */
function ordered(rows: readonly TemplateRow[], def: string): TemplateRow[] {
  const ok = rows.filter((r) => !r.broken);
  const first = ok.find((r) => r.id === def);
  return first ? [first, ...ok.filter((r) => r !== first)] : ok;
}

function TemplateList(p: {
  rows: TemplateRow[] | null;
  def: string;
  picked: string;
  pick: (id: string) => void;
  create: (id: string) => void;
}) {
  if (p.rows === null) return <p class="muted">Načítám šablony…</p>;
  return (
    <ul class="samples" role="listbox" aria-label="Šablona">
      {p.rows.map((r) => (
        <li
          key={r.id}
          class={`sample${r.id === p.picked ? ' selected' : ''}`}
          role="option"
          aria-selected={r.id === p.picked}
          data-testid="new-project-template"
          onClick={() => p.pick(r.id)}
          onDblClick={() => p.create(r.id)}
        >
          <div>
            <strong>{r.name}</strong>{' '}
            <span class="muted">
              {r.id === p.def ? 'výchozí · ' : ''}
              {r.builtin ? 'vestavěná' : `verze ${r.version}`}
            </span>
            <p class="muted">{r.description}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function NewProjectDialog({ s, onClose }: { s: Session; onClose: () => void }) {
  const def = defaultTemplateId();
  const [rows, setRows] = useState<TemplateRow[] | null>(null);
  const [picked, setPicked] = useState(def);
  const [name, setName] = useState('Nový projekt');
  useEffect(() => void templateRows().then((r) => setRows(ordered(r, def))), []);
  const create = (id = picked) => (onClose(), void newFromTemplate(s, id, name));
  return (
    <TemplateDialog
      title="Nový projekt"
      note="ze šablony"
      testid="new-project-dialog"
      onClose={onClose}
      footEnd={
        <>
          <Button onClick={onClose}>Zrušit</Button>
          <Button kind="primary" testid="new-project-create" onClick={() => create()}>
            Vytvořit
          </Button>
        </>
      }
    >
      <label class="template-field">
        Název projektu{' '}
        <input
          data-testid="new-project-name"
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && create()}
        />
      </label>
      <TemplateList rows={rows} def={def} picked={picked} pick={setPicked} create={create} />
      <TemplatePreview id={picked} />
    </TemplateDialog>
  );
}
