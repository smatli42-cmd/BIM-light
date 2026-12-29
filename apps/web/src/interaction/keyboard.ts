// Klávesy, které platí ve všech nástrojích a na všech plochách – půdorys i okno řezu (pravidla-interakce:
// Výběr, Příkazy; katalog kreslení 2.3); co klávesa znamená v rovině plochy, dodá surface.ts.
// Nástroj dostane klávesu první (psaní čísel, Tab, Enter); tady je zbytek.
import type { Vec2 } from '@bim-light/core';
import { stopAdding } from '../session/assembly-add.ts';
import { deleteOpenLevel } from '../session/ceiling-level.ts';
import type { Session } from '../session/session.ts';
import { saveTrace } from '../session/screen-stored.ts';
import { show3D } from '../view3d/state.ts';
import { refuseFields } from '../session/typed-check.ts';
import { endReveal } from '../view3d/reveal.ts';
import { copyToClipboard } from './clipboard.ts';
import { packClip, pullShared } from './clip-share.ts';
import { openSelectedSettings } from '../session/frame-dialog.ts';
import { groupKey, selectedGroups, toggleSuspend } from '../session/groups.ts';
import { excludeSelected } from '../session/group-actions.ts';
import { planSurface, zoomPlan, type Surface } from './surface.ts';
import { NEEDS_SELECTION } from './tools/index.ts';
import type { KeyInfo, ToolId } from './types.ts';
import { SHIFT_TOOL_KEYS, TOOL_KEYS } from '../keys/key-table.ts';
import { hasMovable, moveSelectionParams } from '../session/move-selection.ts';
import { fKey } from '../session/fkeys.ts';
import { backToGroup } from '../session/group-inner.ts';
import { backToAssembly } from '../session/assembly-group.ts';
import { openLibrary } from '../session/library-state.ts';
import { terrainKey } from '../session/terrain-ui.ts';

/** Ctrl+C (do schránky) a Ctrl+D (rovnou vložit) – výběr všech druhů (skupiny-rozbor chyba 4). */
function copyKey(s: Session, paste: boolean): boolean {
  const sel = moveSelectionParams(s.selection);
  const clip = copyToClipboard(s.model, sel, selectedGroups(s).length > 0);
  s.clipboard = clip ? { ...clip, ...packClip(s, sel) } : s.clipboard;
  if (clip && paste) s.setTool('paste');
  else if (clip) s.toast('Zkopírováno do schránky.');
  return true;
}

// Zkratky nástrojů jsou v jedné tabulce kláves (keys/key-table.ts, návrh nápovědy N1).
export { SHIFT_TOOL_KEYS, TOOL_KEYS } from '../keys/key-table.ts';

/** Přiblíží půdorys na všechny stěny (Home) nebo na vybrané (Z). */
export { zoomPlan as zoomTo };

/** Nástroj, který plocha neumí (vložení ze schránky v řezu): místo něj hláška. */
function notHere(s: Session, on: Surface, id: ToolId): boolean {
  if (on.offers(id)) return false;
  s.toast('Tohle jde jen v půdorysu – přepni do okna půdorysu.', 'bad');
  return true;
}

/** Vybráno je ve výkresu: řádek Obsahu pustí klávesy, jinak by si Delete nechal pro sebe. */
function leaveList() {
  const el = globalThis.document?.activeElement as HTMLElement | null | undefined;
  if (el?.closest?.('.cl')) el.blur();
}

function ctrlKey(s: Session, key: string, on: Surface = planSurface(s)): boolean {
  switch (key) {
    case 'z':
      s.undo();
      return true;
    case 'y':
      s.redo();
      return true;
    case 'a':
      leaveList();
      on.selectAll();
      return true;
    case 'c':
      return copyKey(s, false);
    // Ctrl+V: novější výběr z jiné karty (kopie mezi projekty) nahradí vlastní schránku.
    case 'v':
      if (notHere(s, on, 'paste')) return true;
      void pullShared(s).then(() => s.setTool('paste'));
      return true;
    case 'k':
      if (!notHere(s, on, 'scale')) s.setTool('scale');
      return true;
    // Okno nastavení složitého prvku (koncepce rozhraní část 1 bod 3): krov vybrané střechy / trámu.
    case 't':
      return openSelectedSettings(s);
    case 'd':
      return notHere(s, on, 'paste') || copyKey(s, true);
    // Ctrl + / Ctrl − přibližuje jen výkres; velikost rozhraní má vlastní volbu (pokyn uživatele 2026-11-27).
    case '+':
    case '=':
    case '-':
      zoomBy(on.viewport, key === '-' ? 1 / 1.25 : 1.25);
      return true;
  }
  return false;
}

/** Přiblíží výřez kolem středu. */
export const zoomBy = (v: Surface['viewport'], k: number) => v.zoomAt({ x: v.width / 2, y: v.height / 2 }, k);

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
  if (terrainKey(s, k.key)) return true;
  if (k.key !== 'Delete' && k.key !== 'Backspace') return false;
  if (excludeSelected(s)) return true;
  deleteSelected(s);
  return true;
}

/** Smaže výběr; rozdělaný příkaz nad ním (Přesunout, Otočit…) tím končí, nemá už s čím pracovat. */
function deleteSelected(s: Session) {
  if (s.selection.empty || deleteOpenLevel(s)) return;
  s.run('selection.delete', s.selection.byKind());
  if (s.selection.empty && NEEDS_SELECTION.includes(s.tool.id)) s.setTool('select');
}

/** Shift+F2: trasování zapnout / vypnout (koncepce rozhraní 2 G / 3); volba se zapamatuje. */
function toggleTrace(s: Session): boolean {
  s.screen = { ...s.screen, trace: { ...s.screen.trace, on: !s.screen.trace.on } };
  saveTrace(s.screen.trace);
  s.changed();
  return true;
}

/** Esc: ukončí dočasný režim, krok nástroje, nebo nástroj; platí i ve 3D okně místo jediného půdorysu. */
export function escapeKey(s: Session, on: Surface = planSurface(s)): boolean {
  if (endReveal(s) || stopAdding(s) || backToGroup(s) || backToAssembly(s)) return true;
  s.menu = null;
  if (!on.tool.escape() && s.tool.id !== 'select') s.setTool('select');
  return true;
}

/** Enter s nedopsaným nebo neplatným číslem k nástroji nejde (stejně jako klik, controller.ts). */
const refusedEnter = (s: Session, k: KeyInfo, on: Surface): boolean =>
  k.key === 'Enter' && refuseFields(s, on.tool.typedFields?.() ?? []);

/** Zpracuje klávesu; vrací true, když ji použil (prohlížeč pak nedělá nic svého). */
export function handleKey(s: Session, k: KeyInfo, on: Surface = planSurface(s)): boolean {
  if (terrainKey(s, k.key)) return true;
  if (k.key === 'Escape') return escapeKey(s, on);
  // 3D okno (koncepce rozhraní, G 10): F4 výběr, Ctrl+F4 vše; Shift+F4 navíc, Ctrl+F4 si v Chromu bere karta.
  if (k.key === 'F4') {
    show3D(s, !k.ctrl && !k.shift);
    return true;
  }
  if (k.key === 'F2' && k.shift && !k.ctrl && !k.alt) return toggleTrace(s);
  if (!k.ctrl && !k.alt && !k.shift && fKey(s, k.key)) return true;
  if (k.ctrl && k.key.toLowerCase() === 'z' && k.shift) return ctrlKey(s, 'y');
  if (k.ctrl && k.key.toLowerCase() === 'g') return groupKey(s, k.shift);
  if (k.ctrl && ctrlKey(s, k.key.toLowerCase(), on)) return true;
  if (groupKeys(s, k) || refusedEnter(s, k, on) || on.tool.key(k)) return true;
  const arrow = ARROWS[k.key];
  if (arrow && hasMovable(s.selection)) {
    const step = k.ctrl ? 1000 : k.shift ? 100 : 10;
    const sel = moveSelectionParams(s.selection);
    const vector = on.nudge({ x: arrow.x * step, y: arrow.y * step });
    if (vector) s.run('selection.move', { ...sel, vector });
    return true;
  }
  if ((k.key === 'Delete' || k.key === 'Backspace') && on.tool.id === 'select' && excludeSelected(s))
    return true;
  if (k.key === 'Delete' || (k.key === 'Backspace' && on.tool.id === 'select')) {
    deleteSelected(s);
    return true;
  }
  if (k.ctrl || k.alt) return false;
  const lower = k.key.toLowerCase();
  if (lower === 'c') {
    s.snapCycle++;
    return true;
  }
  if (k.key === 'Home') {
    on.zoomTo(false);
    return true;
  }
  if (lower === 'z' && k.shift && on.offers('symbol')) return symbolKey(s);
  if (lower === 'z') {
    on.zoomTo(true);
    return true;
  }
  const tool = (k.shift && SHIFT_TOOL_KEYS[lower]) || TOOL_KEYS[lower];
  if (tool && on.offers(tool)) {
    s.setTool(tool);
    return true;
  }
  return false;
}

/** Shift+Z (Z2): nástroj Značka; je-li už zapnutý, otevře Knihovna › Značky 2D. */
function symbolKey(s: Session): boolean {
  if (s.tool.id === 'symbol') openLibrary(s, 'symbols');
  else s.setTool('symbol');
  return true;
}
