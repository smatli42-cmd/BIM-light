// Klávesy a pravé tlačítko okna výkresu obkladu (tabulka kláves, kontext „Výkres obkladu“; návrh dělení
// ploch 3.3): Zpět / Znovu, Esc, X = Dělit, mezerník = směr čáry, Delete = zrušit dělení, menu dílu.
// Rozděleno z RoomElevationCanvas.tsx (základ 33).
import type { Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { ElevationInput } from './elevation-input.ts';
import { selectParts, selectedParts, unmergeSelected } from './part-actions.ts';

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

/** Esc: konec štětce, výběru bodu počátku, kreslení, menu a rozpracovaných tažení. */
function escape(s: Session, input: ElevationInput) {
  const e2 = s.elevationEdit;
  if (
    e2.brush === undefined &&
    !e2.pickOrigin &&
    !e2.draw &&
    !e2.menu &&
    !input.origins.active &&
    !input.regions.active
  )
    return;
  delete e2.brush;
  input.cancel();
  s.changed();
}

/**
 * Klávesy okna (tabulka kláves, kontext „Výkres obkladu“): Zpět / Znovu, Esc, X = nástroj Dělit, mezerník =
 * směr čáry Dělit, Delete = zrušit dělení vybraných dílů.
 */
export function keyDown(s: Session, index: number, e: KeyboardEvent, input: ElevationInput) {
  if (undoKey(s, index, e)) return e.preventDefault();
  if (s.active !== index || typing(e.target)) return;
  const ed = s.elevationEdit;
  if (e.key === 'Escape') escape(s, input);
  else if (e.key === 'Delete' && selectedParts(s)) unmergeSelected(s);
  else if (/^x$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
    if (ed.draw === 'divide') delete ed.draw;
    else {
      ed.draw = 'divide';
      delete ed.pickOrigin;
    }
    s.changed();
  } else if (e.key === ' ' && ed.draw === 'divide') {
    e.preventDefault();
    ed.divideDir = (ed.divideDir ?? 'v') === 'v' ? 'h' : 'v';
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
