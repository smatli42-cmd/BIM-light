// Obsah → Výkresy (návrh výkresových listů 3.3): výkresy po složkách jako třetí sloupec Organizátoru – klik
// otevře výkres v okně, ve kterém se pracuje, sem jde pustit pohled. Tlačítka Organizátor, + Složka,
// Nový výkres.
import { SHEET_FOLDER_PRESETS, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { activeTabOf, openSheet } from '../../session/section-windows.ts';
import { viewPicked } from '../../session/side-panel.ts';
import { Icon } from '../icons/Icon.tsx';
import { openOrganizer } from '../sheet/organizer-actions.ts';
import { SheetTree } from '../sheet/SheetTree.tsx';

export function SheetsTab({ s }: { s: Session }) {
  const [folderId, setFolder] = useState<Id | null>(null);
  const newSheet = () => {
    const r = s.run('sheet.create', {
      folderId: folderId && s.model.sheetFolders[folderId] ? folderId : null,
    });
    if (r.ok && r.created[0]) openSheet(s, r.created[0]);
  };
  const open = (id: Id) => {
    openSheet(s, id);
    viewPicked(s);
  };
  return (
    <div class="sheets-tab" data-testid="content-sheets">
      <button data-testid="open-organizer" onClick={() => openOrganizer(s)}>
        <Icon name="organizer" size={16} /> Organizátor
      </button>
      <SheetTree
        s={s}
        selected={activeTabOf(s, 'sheet')}
        onPick={open}
        onOpen={open}
        onPickFolder={setFolder}
      />
      {!Object.keys(s.model.sheets).length && (
        <p class="muted">Zatím žádný výkres. Pusť sem pohled, nebo otevři Organizátor.</p>
      )}
      <div class="storey-actions">
        <select
          data-testid="sheets-new-folder"
          value=""
          onChange={(e) =>
            e.currentTarget.value && s.run('sheetFolder.create', { preset: e.currentTarget.value })
          }
        >
          <option value="">+ Složka…</option>
          {SHEET_FOLDER_PRESETS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.prefix} {p.name}
            </option>
          ))}
        </select>
        <button data-testid="sheets-new-sheet" onClick={newSheet}>
          Nový výkres
        </button>
      </div>
    </div>
  );
}
