// Hlavička sloupce tabulky Nastavení zobrazení (návrh nastavení zobrazení 4 a 9, NZ2): název, z čeho se styl
// skládá (předloha podrobnosti, měřítko, kombinace vrstev), u pohledu „upraveno oproti stylu“ s počtem,
// ↺ = obnovit skupinu a ⋯ = nabídka sloupce. Nabídku plní `columnActions` (actions.ts); etapa SP1 do ní přidá
// správu stylu, aniž by se hlavička měnila (návrh šablon a pohledů 2.3).
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { columnActions, resetGroup, type ColumnAction } from './actions.ts';
import type { Column } from './table-model.ts';

function runAction(s: Session, col: Column, a: ColumnAction) {
  if (a.ask === 'confirm' && !window.confirm(`${a.label.replace('…', '')} (${col.name})?`)) return;
  const name = a.ask === 'name' ? window.prompt('Název nového stylu', `${col.name} – kopie`)?.trim() : '';
  if (name === undefined || (a.ask === 'name' && !name)) return;
  a.run(s, name);
}

function Menu({ s, col, close }: { s: Session; col: Column; close: () => void }) {
  return (
    <div class="ds-menu" role="menu" data-testid={`ds-col-menu-${col.name}`}>
      {columnActions(col).map((a) => (
        <button
          key={a.id}
          role="menuitem"
          title={a.title}
          data-testid={`ds-col-action-${a.id}`}
          onClick={() => (close(), runAction(s, col, a))}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

/** „upraveno oproti stylu (N)“ u sloupce pohledu; jiné místní úpravy než položky jen slovem. */
function Changes({ col }: { col: Column }) {
  const c = col.changes;
  if (!c || (!c.items && !c.other)) return <span class="muted">přesně podle stylu</span>;
  const n = c.items ? ` (${c.items})` : '';
  return (
    <span
      class="ds-changed"
      data-testid="ds-view-changed"
      title={c.other ? 'Pohled má i jiné místní úpravy (vrstvy, podrobnost…) – panel Vrstvy' : undefined}
    >
      ● upraveno oproti stylu{n}
    </span>
  );
}

export function ColumnHead({ s, col, group }: { s: Session; col: Column; group: string }) {
  const [open, setOpen] = useState(false);
  const actions = columnActions(col);
  return (
    <th title={col.hint} data-testid={`ds-col-${col.name}`}>
      <div class="ds-col-head">
        <span class="ds-col-name">{col.name}</span>
        {col.editable && (
          <button
            class="ds-reset"
            data-testid={`ds-reset-group-${col.name}`}
            title={`Obnovit výchozí: skupina ${group} · ${col.name}`}
            onClick={() => resetGroup(s, col, group)}
          >
            ↺
          </button>
        )}
        {actions.length > 0 && (
          <button
            class="ds-reset"
            aria-haspopup="menu"
            aria-expanded={open}
            data-testid={`ds-col-more-${col.name}`}
            title={`Nabídka: ${col.name}`}
            onClick={() => setOpen(!open)}
          >
            ⋯
          </button>
        )}
      </div>
      <div class="ds-col-info muted">{col.info.join(' · ')}</div>
      {col.target.kind === 'view' && <Changes col={col} />}
      {open && <Menu s={s} col={col} close={() => setOpen(false)} />}
    </th>
  );
}
