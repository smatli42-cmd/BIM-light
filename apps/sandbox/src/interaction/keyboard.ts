// Klávesy, které platí ve všech nástrojích (pravidla-interakce: Výběr, Příkazy; katalog kreslení 2.3).
// Nástroj dostane klávesu první (psaní čísel, Tab, Enter); tady je zbytek.
import { allWallGeometry, boundsOf, boxSelect, type Vec2 } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { saveTrace } from '../session/screen-stored.ts';
import { show3D } from '../view3d/state.ts';
import { endReveal } from '../view3d/reveal.ts';
import { copyToClipboard } from './clipboard.ts';
import { openSelectedSettings } from '../session/frame-dialog.ts';
import { groupKey, selectedGroups, toggleSuspend } from '../session/groups.ts';
import { excludeSelected } from '../session/group-actions.ts';
import type { KeyInfo } from './types.ts';
import { SHIFT_TOOL_KEYS, TOOL_KEYS } from '../keys/key-table.ts';
import { hasMovable, moveSelectionParams } from '../session/move-selection.ts';

/** Ctrl+C (do schránky) a Ctrl+D (rovnou vložit) – výběr všech druhů (skupiny-rozbor chyba 4). */
function copyKey(s: Session, paste: boolean): boolean {
  const clip = copyToClipboard(
    s.model,
    moveSelectionParams(s.selection, s.model),
    selectedGroups(s).length > 0,
  );
  s.clipboard = clip ?? s.clipboard;
  if (clip && paste) s.setTool('paste');
  else if (clip) s.toast('Zkopírováno do schránky.');
  return true;
}

// Zkratky nástrojů jsou v jedné tabulce kláves (keys/key-table.ts, návrh nápovědy N1).
export { SHIFT_TOOL_KEYS, TOOL_KEYS } from '../keys/key-table.ts';

/** Přiblíží na všechny stěny (Home) nebo na vybrané (Z). */
export function zoomTo(s: Session, onlySelection: boolean) {
  const geoms = [...allWallGeometry(s.model, s.storeyId).values()].filter(
    (g) => !onlySelection || s.selection.walls.includes(g.wallId),
  );
  const pts: Vec2[] = geoms.flatMap((g) => g.outlines.flat());
  if (!pts.length) return;
  const b = boundsOf(pts);
  s.viewport.zoomToBox(b.x0, b.y0, b.x1, b.y1);
}

function ctrlKey(s: Session, key: string): boolean {
  switch (key) {
    case 'z':
      s.editor.undo();
      return true;
    case 'y':
      s.editor.redo();
      return true;
    case 'a': {
      const all = boxSelect(s.model, s.view, { x0: -1e12, y0: -1e12, x1: 1e12, y1: 1e12 }, false, s.filter);
      s.selection.set(
        all.wallIds,
        all.dimensionIds,
        all.openingIds,
        all.slabIds,
        all.slabOpeningIds,
        all.roomIds,
        [],
        [],
        [],
        all.beamIds,
      );
      return true;
    }
    case 'c':
      return copyKey(s, false);
    case 'v':
      s.setTool('paste');
      return true;
    case 'k':
      s.setTool('scale');
      return true;
    // Okno nastavení složitého prvku (koncepce rozhraní část 1 bod 3): krov vybrané střechy / trámu.
    case 't':
      return openSelectedSettings(s);
    case 'd':
      return copyKey(s, true);
    // Ctrl + / Ctrl − přibližuje jen výkres; velikost rozhraní má vlastní volbu (pokyn uživatele 2026-11-27).
    case '+':
    case '=':
    case '-':
      s.viewport.zoomAt({ x: s.viewport.width / 2, y: s.viewport.height / 2 }, key === '-' ? 1 / 1.25 : 1.25);
      return true;
  }
  return false;
}

const ARROWS: Readonly<Record<string, Vec2>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
};

/** Alt+G Pozastavit skupiny (skupiny-rozbor 18). */
const groupKeys = (s: Session, k: KeyInfo): boolean =>
  k.alt && !k.ctrl && k.key.toLowerCase() === 'g' && toggleSuspend(s);

/**
 * Klávesy úprav, které platí i ve 3D okně místo jediného půdorysu (připomínka uživatele 2026-11-29: Del ve 3D
 * nesmazal střechu): Del / Backspace smaže výběr (v režimu úprav skupiny vyloučí prvek), Ctrl+Z / Ctrl+Y.
 */
export function editKey(s: Session, k: KeyInfo): boolean {
  const lower = k.key.toLowerCase();
  if (k.ctrl && !k.alt && (lower === 'z' || lower === 'y')) return ctrlKey(s, k.shift ? 'y' : lower);
  if (k.key !== 'Delete' && k.key !== 'Backspace') return false;
  if (excludeSelected(s)) return true;
  if (!s.selection.empty) s.run('selection.delete', s.selection.deleteParams());
  return true;
}

/** Shift+F2: trasování zapnout / vypnout (koncepce rozhraní 2 G / 3); volba se zapamatuje. */
function toggleTrace(s: Session): boolean {
  s.screen = { ...s.screen, trace: { ...s.screen.trace, on: !s.screen.trace.on } };
  saveTrace(s.screen.trace);
  s.changed();
  return true;
}

/** Zpracuje klávesu; vrací true, když ji použil (prohlížeč pak nedělá nic svého). */
export function handleKey(s: Session, k: KeyInfo): boolean {
  if (k.key === 'Escape') {
    if (endReveal(s)) return true;
    s.menu = null;
    if (!s.tool.escape() && s.tool.id !== 'select') s.setTool('select');
    return true;
  }
  // 3D okno (koncepce rozhraní, G 10): F4 výběr, Ctrl+F4 vše; Shift+F4 navíc, Ctrl+F4 si v Chromu bere karta.
  if (k.key === 'F4') {
    show3D(s, !k.ctrl && !k.shift);
    return true;
  }
  if (k.key === 'F2' && k.shift && !k.ctrl && !k.alt) return toggleTrace(s);
  if (k.ctrl && k.key.toLowerCase() === 'z' && k.shift) return ctrlKey(s, 'y');
  if (k.ctrl && k.key.toLowerCase() === 'g') return groupKey(s, k.shift);
  if (k.ctrl && ctrlKey(s, k.key.toLowerCase())) return true;
  if (groupKeys(s, k) || s.tool.key(k)) return true;
  const arrow = ARROWS[k.key];
  if (arrow && hasMovable(s.selection, s.model)) {
    const step = k.ctrl ? 1000 : k.shift ? 100 : 10;
    const sel = moveSelectionParams(s.selection, s.model);
    s.run('selection.move', { ...sel, vector: { x: arrow.x * step, y: arrow.y * step } });
    return true;
  }
  if ((k.key === 'Delete' || k.key === 'Backspace') && s.tool.id === 'select' && excludeSelected(s))
    return true;
  if (k.key === 'Delete' || (k.key === 'Backspace' && s.tool.id === 'select')) {
    if (!s.selection.empty) s.run('selection.delete', s.selection.deleteParams());
    return true;
  }
  if (k.ctrl || k.alt) return false;
  const lower = k.key.toLowerCase();
  if (lower === 'c') {
    s.snapCycle++;
    return true;
  }
  if (k.key === 'Home') {
    zoomTo(s, false);
    return true;
  }
  if (lower === 'z') {
    zoomTo(s, true);
    return true;
  }
  const tool = (k.shift && SHIFT_TOOL_KEYS[lower]) || TOOL_KEYS[lower];
  if (tool) {
    s.setTool(tool);
    return true;
  }
  return false;
}
