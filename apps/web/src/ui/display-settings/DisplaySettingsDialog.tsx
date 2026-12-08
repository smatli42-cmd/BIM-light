// Okno Nastavení zobrazení – první podoba (návrh nastavení zobrazení 4, etapa NZ1): vlevo skupiny (Významy
// čar a skupiny položek kresby), uprostřed tabulka se styly vedle sebe (nebo s aktivním pohledem), vpravo
// detail vybrané buňky s „proč“. Celé se generuje z katalogu jádra; každá změna je příkaz registru
// (display.setItems, display.setLineMeanings, display.resetItems), Ctrl+Z ji vrátí a výkres se hned překreslí.
import { windowSection } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { useSession } from '../use-session.ts';
import { CellDetail } from './CellDetail.tsx';
import { ItemTable } from './ItemTable.tsx';
import { closeDisplaySettings, displayUi, setDisplayUi } from './state.ts';
import { MEANINGS_GROUP, displayTable, filterRows, type ColumnMode } from './table-model.ts';

const MODES: readonly { id: ColumnMode; label: string; title: string }[] = [
  { id: 'styles', label: 'Styly', title: 'Styly vedle sebe – porovnání a úprava stylu' },
  { id: 'view', label: 'Tento pohled', title: 'Účinná hodnota v aktivním pohledu a jeho místní úprava' },
];

function Toolbar({ s }: { s: Session }) {
  const ui = displayUi(s);
  const meanings = ui.group === MEANINGS_GROUP;
  return (
    <div class="ds-toolbar">
      <span class="muted">Sloupce:</span>
      {MODES.map((m) => (
        <label key={m.id} title={m.title}>
          <input
            type="radio"
            name="ds-mode"
            data-testid={`ds-mode-${m.id}`}
            checked={!meanings && ui.mode === m.id}
            disabled={meanings}
            onChange={() => setDisplayUi(s, { mode: m.id, cell: null })}
          />
          {m.label}
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          data-testid="ds-only-modified"
          checked={ui.onlyModified}
          onChange={(e) => setDisplayUi(s, { onlyModified: e.currentTarget.checked })}
        />
        jen upravené
      </label>
      <input
        class="ds-search"
        placeholder="Hledat položku…"
        data-testid="ds-search"
        value={ui.query}
        onInput={(e) => setDisplayUi(s, { query: e.currentTarget.value })}
      />
    </div>
  );
}

function Groups({ s, groups }: { s: Session; groups: readonly string[] }) {
  const ui = displayUi(s);
  return (
    <ul class="ds-groups" data-testid="ds-groups">
      {groups.map((g) => (
        <li key={g}>
          <button
            class={g === ui.group ? 'on' : ''}
            data-testid={`ds-group-${g}`}
            aria-pressed={g === ui.group}
            onClick={() => setDisplayUi(s, { group: g, cell: null })}
          >
            {g}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function DisplaySettingsDialog({ s }: { s: Session }) {
  useSession(s);
  const ui = displayUi(s);
  if (!ui.open) return null;
  // „Tento pohled“ = to, co aktivní okno ukazuje: řez / pohled na fasádu, jinak půdorys.
  const table = displayTable(s.model, windowSection(s, s.active) ?? s.view, ui.mode, ui.group);
  const rows = filterRows(table.rows, ui.query, ui.onlyModified);
  const row = table.rows.find((r) => r.key === ui.cell?.row);
  const col = table.columns.findIndex((c) => c.id === ui.cell?.column);
  const column = table.columns[col];
  const cell = row?.cells[col];
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && closeDisplaySettings(s)}>
      <div
        class="dialog ds-dialog panel"
        role="dialog"
        aria-label="Nastavení zobrazení"
        data-testid="display-settings-dialog"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') closeDisplaySettings(s);
        }}
      >
        <div class="find-head">
          <strong>Nastavení zobrazení</strong>
          <span class="muted">Změna se hned projeví na výkrese; Ctrl+Z ji vrátí.</span>
          <IconButton
            icon="close"
            label="Zavřít"
            testid="display-settings-close"
            onClick={() => closeDisplaySettings(s)}
          />
        </div>
        <Toolbar s={s} />
        <div class="ds-body">
          <Groups s={s} groups={table.groups} />
          <div class="ds-center">
            <ItemTable s={s} group={ui.group} columns={table.columns} rows={rows} />
          </div>
          {row && column && cell ? (
            <CellDetail s={s} row={row} column={column} cell={cell} />
          ) : (
            <div class="ds-detail muted" data-testid="ds-detail-empty">
              Vyber buňku tabulky: uvidíš, proč je hodnota taková, a můžeš ji změnit.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
