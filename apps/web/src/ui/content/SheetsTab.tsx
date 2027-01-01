// Obsah → Výkresy (návrh výkresových listů 3.3): výkresy po složkách jako třetí sloupec Organizátoru, výchozí
// sbalené – klik otevře výkres v okně, ve kterém se pracuje, klik na kresbu ji na něm označí. Tlačítka Organizátor, + Složka,
// Nový výkres.
import { SHEET_FOLDER_PRESETS, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { activeTabOf, openSheet } from '../../session/section-windows.ts';
import { viewPicked } from '../../session/side-panel.ts';
import { Icon } from '../icons/Icon.tsx';
import { openOrganizer } from '../sheet/organizer-actions.ts';
import { showDrawing } from '../sheet/placed-items.ts';
import { selectedDrawing } from '../sheet/sheet-ui.ts';
import { SheetTree } from '../sheet/SheetTree.tsx';

export function SheetsTab({ s }: { s: Session }) {
  const [folderId, setFolder] = useState<Id | null>(null);
  const rename = useState<Id | null>(null);
  const current = activeTabOf(s, 'sheet');
  const newSheet = () => {
    const r = s.run('sheet.create', {
      folderId: folderId && s.model.sheetFolders[folderId] ? folderId : null,
    });
    const id = r.ok ? r.created[0] : undefined;
    if (id) openSheet(s, id);
    return id;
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
        selected={current}
        folder={folderId}
        drawing={current && selectedDrawing(s, current)}
        rename={rename}
        onPick={(id, _folder, drawingId) => (drawingId ? showDrawing(s, id, drawingId) : open(id))}
        onNew={newSheet}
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
        <button data-testid="sheets-new-sheet" onClick={() => rename[1](newSheet() ?? null)}>
          Nový výkres
        </button>
      </div>
    </div>
  );
}
