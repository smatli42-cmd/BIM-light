// Pravé tlačítko na délkové kótě v řezu a pohledu (jako v půdorysu, menus.ts › dimMenu): Kótovací styl… otevře
// Nastavení kót stylu tohoto pohledu (připomínka uživatele 2026-12-12), Smazat kótu.
import type { Id, Vec2 } from '@bim-light/core';
import { openDimensionSettings } from '../../session/dimension-settings-dialog.ts';
import { oneStep } from '../../session/history.ts';
import type { Session } from '../../session/session.ts';

/** Číslo posunuté kóty zpátky doprostřed (víc kót jeden krok Zpět); null = žádná posunuté číslo nemá. */
export function centerSectionDims(s: Session, ids: readonly Id[]): (() => void) | null {
  const shifted = ids.filter((id) => s.model.sectionDims[id]?.textShift);
  if (!shifted.length) return null;
  return () =>
    oneStep(s, 'Číslo kóty doprostřed', () => {
      for (const dimId of shifted) s.run('sectionDim.update', { dimId, textShift: 0 });
    });
}

export function sectionDimMenu(s: Session, sectionId: Id, dimId: Id, at: Vec2) {
  if (!s.selection.levelDims.includes(dimId)) s.selection.only('levelDimIds', [dimId]);
  const ids = s.selection.levelDims.filter((id) => s.model.sectionDims[id]);
  const center = centerSectionDims(s, ids);
  s.menu = {
    title: 'Kóta',
    at,
    items: [
      { label: 'Kótovací styl…', action: () => openDimensionSettings(s, sectionId) },
      ...(center ? [{ label: 'Číslo kóty doprostřed', action: center }] : []),
      { label: 'Smazat kótu', action: () => s.run('selection.delete', { levelDimIds: ids }) },
    ],
  };
  s.changed();
}
