// Okno Nastavení podlaží (připomínka uživatele 2026-12-01, vzor Archicad Nastavení podlaží / Revit Levels):
// tabulka všech podlaží odshora (číslo, název, úroveň nad ±0,000, výška do dalšího podlaží, nadmořská výška
// Bpv), vybraný řádek a tlačítka Vložit nad / Vložit pod / Duplikovat / Smazat / Otevřít. Každá změna je
// příkaz storey.* (Ctrl+Z ji vrátí). Otevírá se z Nastavení, z hlavičky Podlaží v Obsahu a pravým klikem.
import { storeyRows, type StoreyRow } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { useUndoScope } from '../kit/use-undo-scope.ts';
import { openRoomNumbers } from '../../session/room-numbers.ts';
import { openStorey } from '../../session/sets.ts';
import { IconButton } from '../icons/Icon.tsx';
import { useSession } from '../use-session.ts';
import {
  closeStoreySettings,
  deleteStorey,
  duplicateStorey,
  insertStorey,
  storeySettingsSelected,
} from './storey-actions.ts';
import { StoreyTableRow } from './StoreyTableRow.tsx';
import { StoreyFurnitureLabels } from '../furniture/FurnitureLabels.tsx';

function Actions({ s, id }: { s: Session; id: string }) {
  return (
    <div class="storey-actions">
      <button
        data-testid="storey-insert-above"
        title="Nové podlaží nad vybraným; podlaží nad ním se posunou nahoru"
        onClick={() => insertStorey(s, id, 'above')}
      >
        Vložit nad
      </button>
      <button
        data-testid="storey-insert-below"
        title="Nové podlaží pod vybraným; pod ±0,000 roste budova dolů (1.PP, 2.PP)"
        onClick={() => insertStorey(s, id, 'below')}
      >
        Vložit pod
      </button>
      <button
        data-testid="storey-duplicate"
        title="Kopie podlaží i s prvky, vloží se nad vybrané"
        onClick={() => duplicateStorey(s, id)}
      >
        Duplikovat
      </button>
      <button
        data-testid="storey-delete"
        title="Smaže prázdné podlaží; podlaží nad ním sjedou dolů"
        onClick={() => deleteStorey(s, id)}
      >
        Smazat
      </button>
      <button
        data-testid="storey-renumber"
        title="Čísla místností podlaží v řadě po řádcích zleva shora"
        onClick={() => openRoomNumbers(s, id)}
      >
        Přečíslovat místnosti…
      </button>
      <StoreyFurnitureLabels s={s} storeyId={id} />
      <span class="spacer" />
      <button data-testid="storey-open" disabled={s.storeyId === id} onClick={() => openStorey(s, id)}>
        Otevřít
      </button>
      <button data-testid="storey-settings-done" onClick={() => closeStoreySettings(s)}>
        Hotovo
      </button>
    </div>
  );
}

function Table(p: { s: Session; rows: readonly StoreyRow[]; selected: string }) {
  return (
    <table class="storey-table">
      <thead>
        <tr>
          <th title="Nadzemní 1, 2…, podzemní −1, −2…">Č.</th>
          <th>Název</th>
          <th title="Úroveň podlaží nad ±0,000 (mm)">Úroveň</th>
          <th title="Konstrukční výška = výška do dalšího podlaží (mm)">Výška</th>
          <th title="Nadmořská výška úrovně (m Bpv, z polohy projektu)">Bpv (m)</th>
        </tr>
      </thead>
      <tbody>
        {[...p.rows].reverse().map((r) => (
          <StoreyTableRow key={r.id} s={p.s} row={r} selected={r.id === p.selected} />
        ))}
      </tbody>
    </table>
  );
}

export function StoreySettingsDialog({ s }: { s: Session }) {
  useSession(s);
  const selected = storeySettingsSelected(s);
  useUndoScope(s, 'storey-settings', !!selected);
  if (!selected) return null;
  const buildingId = s.model.storeys[s.storeyId]?.buildingId;
  const rows = storeyRows(s.model, buildingId);
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && closeStoreySettings(s)}>
      <div
        class="dialog storey-settings panel"
        role="dialog"
        aria-label="Nastavení podlaží"
        data-testid="storey-settings"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') closeStoreySettings(s);
        }}
      >
        <div class="find-head">
          <strong>Nastavení podlaží ({rows.length})</strong>
          <span class="muted">
            Hodnoty v mm, zapíše Enter i opuštění pole; Ctrl+Z vrátí. Změna výšky posune podlaží nad ním, v
            suterénu podlaží pod ním.
          </span>
          <IconButton
            icon="close"
            label="Zavřít"
            testid="storey-settings-close"
            onClick={() => closeStoreySettings(s)}
          />
        </div>
        <Table s={s} rows={rows} selected={selected} />
        <Actions s={s} id={selected} />
      </div>
    </div>
  );
}
