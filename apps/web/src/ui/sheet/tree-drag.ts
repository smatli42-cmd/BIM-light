// Tažení ve stromu výkresů (navrh-obsah OB6): pohled nebo kresba na výkres i na kterýkoli řádek pod ním, na složku
// a do prázdna (nový výkres, název hned k přepsání); výkres mezi výkresy a do složky. Místo ukáže rámeček nebo čára.
import { sheetsInFolder, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { showDrop } from '../content-list/folder-drag.ts';
import { dragSources, moveSheet, pick, SHEET_MIME, SOURCE_MIME } from './organizer-actions.ts';
import { placeMany } from './organizer-picks.ts';
import { openSheets, type TreeCtx } from './tree-ctx.ts';

/** Co se ve stromu táhne: výkres, nebo jedna jeho kresba. */
let moving: { readonly sheetId: Id; readonly drawingId?: Id } | null = null;

export function startDrag(e: DragEvent, sheetId: Id, drawingId?: Id) {
  if (!e.dataTransfer) return;
  moving = { sheetId, ...(drawingId && { drawingId }) };
  e.dataTransfer.setData(SHEET_MIME, sheetId);
  e.dataTransfer.effectAllowed = 'move';
}

export function endDrag() {
  moving = null;
  showDrop(null);
}

/** Kam se pouští: výkres na místě `index` ve složce, složka, nebo prázdno (null). */
export interface Goal {
  readonly sheetId?: Id;
  readonly folderId: Id | null;
  readonly index?: number;
}

const isView = (e: DragEvent) => !!e.dataTransfer?.types.includes(SOURCE_MIME);

/** Co by puštění udělalo: dovnitř, před výkres, za něj, nebo nic (kresba zpátky na svůj výkres). */
function placeAt(s: Session, e: DragEvent, goal: Goal): 'into' | 'before' | 'after' | null {
  if (isView(e)) return 'into';
  if (!moving || !e.dataTransfer?.types.includes(SHEET_MIME)) return null;
  if (goal.sheetId === moving.sheetId) return null;
  if (moving.drawingId || !goal.sheetId) return 'into';
  const from = sheetsInFolder(s.model, goal.folderId).findIndex((x) => x.id === moving?.sheetId);
  return from >= 0 && from < (goal.index ?? 0) ? 'after' : 'before';
}

/** Přesune kresbu na výkres, nebo na nový ve složce; vrátí ho. */
export function moveDrawing(s: Session, sheetId: Id, drawingId: Id, to: Goal): Id | undefined {
  const where = to.sheetId ? { toSheetId: to.sheetId } : to.folderId ? { folderId: to.folderId } : {};
  const r = s.run('sheet.transferDrawing', { sheetId, drawingId, ...where });
  return r.ok ? (to.sheetId ?? r.created[0]) : undefined;
}

/** Výkres, na který něco přibylo, se vybere a rozbalí; nový nabídne název k přepsání. */
export function showFilled(c: TreeCtx, sheetId: Id | undefined, isNew: boolean) {
  if (!sheetId) return;
  pick(c.s, { sheetId, folderId: c.s.model.sheets[sheetId]?.folderId ?? null });
  openSheets(c, [sheetId], true);
  if (isNew) c.setRenaming(sheetId);
}

function drop(c: TreeCtx, e: DragEvent, goal: Goal) {
  const { s } = c;
  const sources = dragSources(e);
  if (sources) {
    const to = goal.sheetId ? { sheetId: goal.sheetId } : { folderId: goal.folderId };
    showFilled(c, placeMany(s, sources, to), !goal.sheetId);
  } else if (moving?.drawingId)
    showFilled(c, moveDrawing(s, moving.sheetId, moving.drawingId, goal), !goal.sheetId);
  else if (moving) moveSheet(s, moving.sheetId, goal.folderId, goal.index);
}

/** Cíl tažení. `mark` = prvek, který se orámuje, není-li to sám cíl (pruh pro nový výkres). */
export function dropTarget(c: TreeCtx, goal: Goal, mark?: () => HTMLElement | null) {
  return {
    onDragOver: (e: DragEvent) => {
      e.stopPropagation();
      const place = placeAt(c.s, e, goal);
      if (place) e.preventDefault();
      // Pruh slibuje nový výkres; přetažený výkres se jen přesune ze složky ven.
      const zone = isView(e) || moving?.drawingId ? mark?.() : null;
      showDrop(place && (zone ?? (e.currentTarget as HTMLElement)), place ?? undefined);
    },
    onDrop: (e: DragEvent) => {
      e.stopPropagation();
      const place = placeAt(c.s, e, goal);
      showDrop(null);
      if (!place) return;
      e.preventDefault();
      drop(c, e, goal);
      moving = null;
    },
  };
}
