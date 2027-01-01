// Okno Nastavení zobrazení (návrh nastavení zobrazení 4, etapy NZ1–NZ2): vlevo skupiny (Významy čar a skupiny
// položek kresby), uprostřed tabulka se sloupci vedle sebe (styly, aktivní pohled, nebo tovární podrobnosti)
// a pod ní náhled vzorku v každém sloupci, vpravo detail vybrané buňky s „proč“. Jednoduché / Podrobné
// přepíná, zda se ukazuje jen viditelnost, nebo i pera, typy čar a barvy. Celé se generuje z katalogu jádra;
// každá změna je příkaz registru (display.setItems, display.setLineMeanings, display.resetItems), Ctrl+Z ji
// vrátí a výkres i náhled se hned překreslí.
import { shownView, windowSection } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { useUndoScope } from '../kit/use-undo-scope.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { useSession } from '../use-session.ts';
import { CellDetail } from './CellDetail.tsx';
import { ItemTable } from './ItemTable.tsx';
import { loadDisplayPackage, saveDisplayPackage } from './package-actions.ts';
import { PaperSizesCard } from './PaperSizes.tsx';
import { PreviewPanel } from './PreviewPanel.tsx';
import { closeDisplaySettings, displayUi, setDisplayUi, type Look } from './state.ts';
import { MEANINGS_GROUP, displayTable, filterRows, type ColumnMode, type Table } from './table-model.ts';
import { slovo } from '../../session/sada-okna.ts';

const MODES: readonly { id: ColumnMode; label: string; title: string }[] = [
  {
    id: 'styles',
    label: slovo('Styly', 'Sady'),
    title: slovo('Styly vedle sebe – porovnání a úprava stylu', 'Sady vedle sebe – porovnání a úprava sady'),
  },
  { id: 'view', label: 'Tento pohled', title: 'Účinná hodnota v aktivním pohledu a jeho místní úprava' },
  { id: 'details', label: 'Podrobnosti', title: 'Tovární hodnoty hrubé, střední a jemné podrobnosti' },
];

const LOOKS: readonly { id: Look; label: string; title: string }[] = [
  { id: 'simple', label: 'Jednoduché', title: 'Jen co se kreslí (vidět / skrýt) a volby' },
  { id: 'full', label: 'Podrobné', title: 'I pero, typ čáry a barva' },
];

function LookSwitch({ s }: { s: Session }) {
  const ui = displayUi(s);
  return (
    <div class="seg ds-look" role="group" aria-label="Rozsah">
      {LOOKS.map((l) => (
        <button
          key={l.id}
          title={l.title}
          data-testid={`ds-look-${l.id}`}
          aria-pressed={ui.look === l.id}
          class={ui.look === l.id ? 'active' : ''}
          onClick={() => setDisplayUi(s, { look: l.id })}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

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
      <LookSwitch s={s} />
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

/** Detail vybrané buňky, nebo nápověda, když není nic vybráno. */
function Detail({ s, table }: { s: Session; table: Table }) {
  const ui = displayUi(s);
  const row = table.rows.find((r) => r.key === ui.cell?.row);
  const col = table.columns.findIndex((c) => c.id === ui.cell?.column);
  const column = table.columns[col];
  const cell = row?.cells[col];
  if (row && column && cell) return <CellDetail s={s} row={row} column={column} cell={cell} />;
  return (
    <div class="ds-detail muted" data-testid="ds-detail-empty">
      Vyber buňku tabulky: uvidíš, proč je hodnota taková, a můžeš ji změnit.
    </div>
  );
}

export function DisplaySettingsDialog({ s }: { s: Session }) {
  useSession(s);
  const ui = displayUi(s);
  useUndoScope(s, 'display-settings', ui.open);
  if (!ui.open) return null;
  // „Tento pohled“ = to, co aktivní okno ukazuje: řez / pohled na fasádu, jinak půdorys.
  const view = windowSection(s, s.active) ?? shownView(s);
  const table = displayTable(s.model, view, ui.mode, ui.group);
  const rows = filterRows(table.rows, ui.query, ui.onlyModified);
  return (
    <Dialog
      title="Nastavení zobrazení"
      testid="display-settings-dialog"
      size="lg"
      class="ds-dialog"
      note="Změna se hned projeví na výkrese; Ctrl+Z ji vrátí."
      closeTestid="display-settings-close"
      onClose={() => closeDisplaySettings(s)}
      footStart={
        <>
          <PaperSizesCard s={s} />
          <Button
            testid="ds-package-load"
            title={slovo(
              'Styly, vrstvy, pravidla a pera ze souboru JSON',
              'Sady, vrstvy, pravidla a pera ze souboru JSON',
            )}
            onClick={() => void loadDisplayPackage(s)}
          >
            Načíst balíček zobrazení…
          </Button>
          <Button
            testid="ds-package-save"
            title={slovo(
              'Uloží styly, vrstvy, pravidla a pera projektu do souboru pro jiný projekt',
              'Uloží sady, vrstvy, pravidla a pera projektu do souboru pro jiný projekt',
            )}
            onClick={() => void saveDisplayPackage(s)}
          >
            Uložit balíček…
          </Button>
        </>
      }
    >
      <Toolbar s={s} />
      <div class="ds-body">
        <Groups s={s} groups={table.groups} />
        <div class="ds-center">
          <ItemTable s={s} group={ui.group} columns={table.columns} rows={rows} />
          <PreviewPanel s={s} columns={table.columns} view={view} group={ui.group} />
        </div>
        <Detail s={s} table={table} />
      </div>
    </Dialog>
  );
}
