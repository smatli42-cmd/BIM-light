// Přesunout kresbu na jiný výkres (návrhy 12-30, A2): výběr výkresu v info boxu kresby. Kresba si nechá polohu, ořez
// i titulek (sheet.transferDrawing); co na menším listu přečnívá, řekne upozornění příkazu.
import { orderedSheets, sheetLabel, type Sheet, type SheetDrawing } from '@bim-light/core';
import { openSheet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';

export function TransferRow({ s, sh, d }: { s: Session; sh: Sheet; d: SheetDrawing }) {
  const others = orderedSheets(s.model).filter((x) => x.id !== sh.id);
  if (!others.length) return null;
  const move = (toSheetId: string) => {
    if (!toSheetId || !s.run('sheet.transferDrawing', { sheetId: sh.id, drawingId: d.id, toSheetId }).ok)
      return;
    const to = s.model.sheets[toSheetId];
    const open = { label: 'Otevřít výkres', run: () => openSheet(s, toSheetId) };
    if (to) s.toast(`Kresba je na výkresu ${sheetLabel(s.model, to)}.`, 'ok', open);
  };
  return (
    <label class="pi-row">
      <span class="pi-label">Přesunout</span>
      <select
        data-testid="sheet-drawing-transfer"
        title="Přesune kresbu na jiný výkres; poloha na papíře, ořez i titulek zůstanou"
        value=""
        onChange={(e) => {
          const { value } = e.currentTarget;
          e.currentTarget.value = '';
          move(value);
        }}
      >
        <option value="">na výkres…</option>
        {others.map((x) => (
          <option key={x.id} value={x.id}>
            {sheetLabel(s.model, x)}
          </option>
        ))}
      </select>
    </label>
  );
}
