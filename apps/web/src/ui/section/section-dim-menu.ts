// Pravé tlačítko na délkové kótě v řezu a pohledu (jako v půdorysu, menus.ts › dimMenu): Kótovací styl… otevře
// Nastavení kót stylu tohoto pohledu (připomínka uživatele 2026-12-12), Smazat kótu.
import type { Id, Vec2 } from '@bim-light/core';
import { openDimensionSettings } from '../../session/dimension-settings-dialog.ts';
import type { Session } from '../../session/session.ts';

export function sectionDimMenu(s: Session, sectionId: Id, dimId: Id, at: Vec2) {
  if (!s.selection.levelDims.includes(dimId)) s.selection.only('levelDimIds', [dimId]);
  const ids = s.selection.levelDims.filter((id) => s.model.sectionDims[id]);
  s.menu = {
    title: 'Kóta',
    at,
    items: [
      { label: 'Kótovací styl…', action: () => openDimensionSettings(s, sectionId) },
      { label: 'Smazat kótu', action: () => s.run('selection.delete', { levelDimIds: ids }) },
    ],
  };
  s.changed();
}
