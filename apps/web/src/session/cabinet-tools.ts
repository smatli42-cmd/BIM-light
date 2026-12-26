// Nástroje editoru skříně (připomínka uživatele k náhledu A1 2026-12-15 / 5): zapnutý nástroj (Kóta, Na plochu,
// umístění výřezu) platí, dokud ho Esc nebo ikona Vybrat nevypne – jako v půdorysu (Esc → Výběr). Zapnutí
// jednoho nástroje vypne ostatní. Jen stav rozhraní.
import type { Id } from '@bim-light/core';
import { boardCutoutPlacing, startBoardCutoutPlacing } from './board-cutout-place.ts';
import { dimToolOn, escapeDimTool, toggleDimTool } from './cabinet-dim-tool.ts';
import { faceToolOf, setFaceTool } from './cabinet-face-tool.ts';
import { insideToolOf, setInsideTool } from './cabinet-inside-tool.ts';
import { legToolOf, setLegTool } from './cabinet-leg-tool.ts';
import { paintToolOf, setPaintTool } from './cabinet-paint-tool.ts';
import { placeToolOf, setPlaceTool } from './item-place-tool.ts';
import type { Session } from './session.ts';

/** Je v editoru skříně zapnutý nějaký nástroj (jinak platí Vybrat)? */
export const editorToolOn = (id: Id) =>
  dimToolOn(id) ||
  !!faceToolOf(id) ||
  !!insideToolOf(id) ||
  !!legToolOf(id) ||
  !!boardCutoutPlacing(id) ||
  !!placeToolOf(id) ||
  !!paintToolOf(id);

/** Vybrat: vypne všechny nástroje editoru. */
export function selectEditorTool(s: Session, id: Id) {
  if (dimToolOn(id)) toggleDimTool(s, id);
  if (faceToolOf(id)) setFaceTool(s, id, null);
  if (insideToolOf(id)) setInsideTool(s, id, null);
  if (legToolOf(id)) setLegTool(s, id, null);
  if (boardCutoutPlacing(id)) startBoardCutoutPlacing(s, null);
  if (placeToolOf(id)) setPlaceTool(s, id, null);
  if (paintToolOf(id)) setPaintTool(s, id, null);
  s.changed();
}

/** Esc: nejdřív zahodí rozdělanou kótu, pak vypne nástroj (zpět Vybrat); vrací, jestli něco udělal. */
export function escapeEditorTool(s: Session, id: Id): boolean {
  if (dimToolOn(id)) return escapeDimTool(s, id);
  if (!editorToolOn(id)) return false;
  selectEditorTool(s, id);
  return true;
}
