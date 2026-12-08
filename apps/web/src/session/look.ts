// Vzhled rozhraní (koncepce rozhraní, část 5): motiv, podklad výkresu a velikost rozhraní; volba se zapamatuje.
// Přesunuto ze session.ts (základ 33 – velikost souboru), chování beze změny.
import type { Paper } from '../render/paper.ts';
import { applyTheme, saveUi, type Theme } from '../ui/theme.ts';
import type { Session } from './session.ts';
import { applyUiSize, type UiSize } from './ui-scale.ts';

/** Přepne motiv (světlý / tmavý), podklad výkresu nebo velikost rozhraní a zapamatuje volbu. */
export function setLook(s: Session, look: { theme?: Theme; paper?: Paper; size?: UiSize }) {
  s.theme = look.theme ?? s.theme;
  s.paper = look.paper ?? s.paper;
  s.uiSize = look.size ?? s.uiSize;
  applyTheme(s.theme);
  applyUiSize(s.uiSize);
  saveUi({ theme: s.theme, paper: s.paper, size: s.uiSize });
  s.changed();
}
