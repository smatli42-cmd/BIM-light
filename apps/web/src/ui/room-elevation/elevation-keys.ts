// Klávesy a pravé tlačítko okna výkresu obkladu (tabulka kláves, kontext „Výkres obkladu“; návrh dělení
// ploch 3.3): Zpět / Znovu, Esc, X = Dělit, mezerník = směr čáry, Delete = zrušit dělení, menu dílu.
// Rozděleno z RoomElevationCanvas.tsx (základ 33).
import type { Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { ElevationInput } from './elevation-input.ts';
import { ELEVATION_LOCK_KEY, ELEVATION_TOOL_KEYS } from '../../keys/key-table.ts';
import { setTool, toggleLock, type ElevationTool } from '../../session/elevation-tools.ts';
import { pickTool } from './ElevationTools.tsx';
import { removeSelectedDivider, selectParts, selectedParts, unmergeSelected } from './part-actions.ts';

/** Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) v aktivním okně výkresu: jedno Zpět vrátí celé tažení počátku. */
function undoKey(s: Session, index: number, e: KeyboardEvent): boolean {
  const t = e.target;
  if (
    s.active !== index ||
    t instanceof HTMLInputElement ||
    t instanceof HTMLSelectElement ||
    t instanceof HTMLTextAreaElement
  )
    return false;
  if (!(e.ctrlKey || e.metaKey) || !/^[zy]$/i.test(e.key)) return false;
  if (e.key.toLowerCase() === 'z' && !e.shiftKey) s.undo();
  else s.redo();
  s.changed();
  return true;
}

const typing = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement;

/** Esc: konec rozpracované akce a zpět na Výběr (VO1). */
function escape(s: Session, input: ElevationInput) {
  input.cancel();
  setTool(s.elevationEdit, 'select');
  s.changed();
}

const plain = (e: KeyboardEvent) => !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;

/** Klávesa nástroje z tabulky kláves (V, X, R, O, B), nebo null. */
function toolKey(e: KeyboardEvent): ElevationTool | null {
  if (!plain(e)) return null;
  const hit = Object.entries(ELEVATION_TOOL_KEYS).find(([, t]) => t.keys === e.key.toUpperCase());
  return hit ? (hit[0] as ElevationTool) : null;
}

/**
 * Klávesy okna (tabulka kláves, kontext „Výkres obkladu“): Zpět / Znovu, Esc = Výběr, nástroje, L = zámek,
 * mezerník = směr čáry Dělit, Delete = smazat vybranou čáru / zrušit dělení vybraných dílů.
 */
export function keyDown(s: Session, index: number, e: KeyboardEvent, input: ElevationInput) {
  if (undoKey(s, index, e)) return e.preventDefault();
  if (s.active !== index || typing(e.target)) return;
  const ed = s.elevationEdit;
  // Šikmá čára: číslo, Tab, Enter, Backspace a první Esc patří kreslicímu motoru (standard 2.12).
  const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
  if (input.regions.freeOn && input.regions.free.key(k)) {
    e.preventDefault();
    s.changed();
    return;
  }
  const tool = toolKey(e);
  if (e.key === 'Escape') escape(s, input);
  else if (e.key === 'Delete') {
    if (!removeSelectedDivider(s) && selectedParts(s)) unmergeSelected(s);
  } else if (tool) {
    input.cancel();
    pickTool(s, tool);
  } else if (plain(e) && e.key.toUpperCase() === ELEVATION_LOCK_KEY.keys) {
    toggleLock(ed);
    s.changed();
  } else if (e.key === ' ' && ed.draw === 'divide') {
    e.preventDefault();
    const order = ['v', 'h', 'free'] as const;
    input.regions.free.cancel();
    ed.divideDir = order[(order.indexOf(ed.divideDir ?? 'v') + 1) % order.length] ?? 'v';
    s.changed();
  }
}

/** Pravé tlačítko na dílu: vybere ho (když už není ve výběru) a otevře menu; mimo díl menu zavře. */
export function contextMenu(s: Session, input: ElevationInput, p: Vec2, canvas: HTMLCanvasElement) {
  const part = input.regions.partAt(p);
  if (!part) delete s.elevationEdit.menu;
  else {
    const x = selectedParts(s);
    const mine = x && x.face.wallId === part.wallId && x.face.side === part.side;
    if (!mine || !x.ids.includes(part.part.id)) selectParts(s, part, [part.part.id]);
    s.elevationEdit.menu = { x: p.x + canvas.offsetLeft, y: p.y + canvas.offsetTop };
  }
  s.changed();
}
