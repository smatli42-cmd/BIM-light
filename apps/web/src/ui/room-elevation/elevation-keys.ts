// Klávesy a pravé tlačítko okna výkresu obkladu (tabulka kláves, kontext „Výkres obkladu“; návrh dělení
// ploch 3.3): Zpět / Znovu, Esc, X / Shift+X / Alt+X = Dělit svisle / vodorovně / šikmo, mezerník = směr čáry, Delete = zrušit dělení, menu dílu.
// Rozděleno z RoomElevationCanvas.tsx (základ 33).
import { escapeSelection } from '../../interaction/escape.ts';
import { fieldKeepsKey } from '../../keys/field.ts';
import { is3DFocused } from '../../view3d/state.ts';
import type { Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { strokeStep } from '../../session/stroke.ts';
import type { ElevationInput } from './elevation-input.ts';
import { ELEVATION_LOCK_KEY, ELEVATION_TOOL_KEYS } from '../../keys/key-table.ts';
import {
  activeTool,
  nextDivideDir,
  setTool,
  toggleLock,
  type ElevationButton,
} from '../../session/elevation-tools.ts';
import { nudgeDivider } from './divider-drag.ts';
import { pickTool } from './ElevationTools.tsx';
import { clearViewport, hideViewport, selectedViewport } from './viewport-actions.ts';
import {
  freeBlockedOn,
  removeSelectedDivider,
  selectParts,
  selectedParts,
  unmergeSelected,
} from './part-actions.ts';

/** Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) v aktivním okně výkresu: jedno Zpět vrátí celé tažení počátku. */
function undoKey(s: Session, index: number, e: KeyboardEvent, input: ElevationInput): boolean {
  if (s.active !== index || fieldKeepsKey(e)) return false;
  if (!(e.ctrlKey || e.metaKey) || !/^[zy]$/i.test(e.key)) return false;
  const dir = e.key.toLowerCase() === 'z' && !e.shiftKey ? 'undo' : 'redo';
  // Šikmá čára: Zpět ubere číslo nebo první bod (standard 2.12).
  if (input.regions.freeOn && strokeStep(s, input.regions.free, dir)) return (s.changed(), true);
  // Tah drží polohu z doby před Zpět – potvrzení by vrácený krok obnovilo.
  input.dropDrag();
  if (dir === 'undo') s.undo();
  else s.redo();
  s.changed();
  return true;
}

/** Esc: konec rozpracované akce a zpět na Výběr (VO1); ve Výběru bez práce zruší výběr (standard 2.15). */
function escape(s: Session, input: ElevationInput) {
  const busy = input.busy || activeTool(s.elevationEdit) !== 'select' || !!selectedViewport(s, input.id);
  if (!busy && !s.elevationEdit.menu) escapeSelection(s);
  input.cancel();
  clearViewport(s);
  setTool(s.elevationEdit, 'select');
  s.changed();
}

/** Klávesa „Shift+X“ / „Alt+X“ / „X“ z tabulky; písmeno podle fyzické klávesy (Alt na Macu mění znak). */
export function keyMatches(
  keys: string,
  e: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>,
) {
  const parts = keys.split('+');
  const letter = parts.at(-1) ?? '';
  if (e.ctrlKey || e.metaKey) return false;
  if (e.shiftKey !== parts.includes('Shift') || e.altKey !== parts.includes('Alt')) return false;
  return e.code ? e.code === `Key${letter}` : e.key.toUpperCase() === letter;
}

const ARROWS: Readonly<Record<string, Vec2>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: -1 },
};

/** Šipky posunou vybranou dělicí čáru: 10 mm, Shift 100, Ctrl 1000 (standard 2.7). */
function nudgeKey(s: Session, e: KeyboardEvent, input: ElevationInput): boolean {
  const dir = ARROWS[e.key];
  if (!dir || e.altKey || input.busy) return false;
  const step = e.ctrlKey || e.metaKey ? 1000 : e.shiftKey ? 100 : 10;
  if (!nudgeDivider(s, input.id, dir, step)) return false;
  s.changed();
  return true;
}

/** Tlačítko nástroje z tabulky kláves (V, X, Shift+X, Alt+X, R, O, B), nebo null. */
function toolKey(e: KeyboardEvent): ElevationButton | null {
  const hit = Object.entries(ELEVATION_TOOL_KEYS).find(([, t]) => keyMatches(t.keys, e));
  return hit ? (hit[0] as ElevationButton) : null;
}

/**
 * Klávesy okna (tabulka kláves, kontext „Výkres obkladu“): Zpět / Znovu, Esc = Výběr, nástroje, L = zámek,
 * mezerník = směr čáry Dělit, Delete = smazat vybranou čáru / zrušit dělení vybraných dílů.
 */
export function keyDown(s: Session, index: number, e: KeyboardEvent, input: ElevationInput) {
  // Pracuje se ve vedlejším 3D okně: klávesy patří jemu.
  if (is3DFocused(s)) return;
  if (undoKey(s, index, e, input)) return e.preventDefault();
  if (s.active !== index || fieldKeepsKey(e)) return;
  const ed = s.elevationEdit;
  // Šikmá čára: číslo, Tab, Enter, Backspace a první Esc patří kreslicímu motoru (standard 2.12).
  const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
  if (input.regions.freeOn && input.regions.free.key(k)) {
    e.preventDefault();
    s.changed();
    return;
  }
  // Tah a kreslení: číslo, Tab, Backspace, Enter (standard 2.4, 2.12).
  if (!k.ctrl && !k.alt && input.key(k.key)) {
    e.preventDefault();
    s.changed();
    return;
  }
  if (nudgeKey(s, e, input)) return e.preventDefault();
  // Home / Z = celý výkres (standard 2.16); rozdělaný tah ani nástroj to nezruší.
  if (e.key === 'Home' || keyMatches('Z', e)) {
    e.preventDefault();
    input.refit = true;
    s.changed();
    return;
  }
  const tool = toolKey(e);
  if (e.key === 'Escape') escape(s, input);
  else if (e.key === 'Delete') {
    const vp = selectedViewport(s, input.id);
    if (vp) hideViewport(s, input.id, vp);
    else if (!removeSelectedDivider(s) && selectedParts(s)) unmergeSelected(s);
  } else if (tool) {
    e.preventDefault();
    // Dělit šikmo na obloukové stěně: nic se neruší, stavový řádek řekne proč (jako bublina neaktivní ikony).
    const blocked = tool === 'divide-free' ? freeBlockedOn(s) : null;
    if (blocked) ed.status = blocked;
    else {
      input.cancel();
      pickTool(s, tool);
    }
    s.changed();
  } else if (keyMatches(ELEVATION_LOCK_KEY.keys, e)) {
    toggleLock(ed);
    s.changed();
  } else if (e.key === ' ' && ed.draw === 'divide') {
    e.preventDefault();
    input.regions.free.cancel();
    ed.divideDir = nextDivideDir(ed, !freeBlockedOn(s));
    s.changed();
  }
}

/** Pravé tlačítko na dílu: vybere ho (když už není ve výběru) a otevře menu; mimo díl menu zavře. */
export function contextMenu(s: Session, input: ElevationInput, p: Vec2, canvas: HTMLCanvasElement) {
  const part = input.regions.partAt(p);
  delete s.elevationEdit.viewport;
  if (!part && input.viewports.pick(p)) delete s.elevationEdit.menu;
  else if (!part) delete s.elevationEdit.menu;
  else {
    const x = selectedParts(s);
    const mine = x && x.face.wallId === part.wallId && x.face.side === part.side;
    if (!mine || !x.ids.includes(part.part.id)) selectParts(s, part, [part.part.id]);
    s.elevationEdit.menu = { x: p.x + canvas.offsetLeft, y: p.y + canvas.offsetTop };
  }
  s.changed();
}
