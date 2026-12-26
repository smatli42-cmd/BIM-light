// Výběr dílce ve 3D pohledu editoru skříně (připomínka uživatele k náhledu A1 2026-12-15 / 2, přepínač
// atyp-a1): krátký klik (do 4 px, jinak otáčení) vybere dílec pod kurzorem stejně jako klik v čele, řezu
// a půdorysu – paprsek prohlížeče jako ve 3D okně projektu (Viewer.pickAll), Ctrl / Shift přidá nebo ubere,
// klik mimo dílce výběr zruší. Panel dílce a Delete jdou přes společný výběr (session/cabinet-board.ts).
import { paintClick } from '../../session/cabinet-paint-tool.ts';
import {
  isLegId,
  itemPickId,
  partPickId,
  partSolidIds,
  pickedItem,
  type Cabinet,
  type Model,
} from '@bim-light/core';
import { useRef } from 'preact/hooks';
import { pickAutoDim, pickedAutoDimsOf } from '../../session/cabinet-auto-dims.ts';
import { pickDim, pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { pickBoard } from '../../session/cabinet-board.ts';
import { flag } from '../../flags.ts';
import { placeClick } from '../../interaction/item-placer.ts';
import type { Session } from '../../session/session.ts';
import type { Viewer } from '../../view3d/viewer.ts';

/** Tělesa vybraných dílců: noha, lub, lišta a podnož z víc kusů svítí celé. */
export const selection3d = (m: Model, c: Cabinet, picked: readonly string[]): string[] =>
  picked.flatMap((id) => (partPickId(id) ? partSolidIds(m, c, id) : [pickedItem(m, id)?.id ?? id]));

/** Dílec skříně pod bodem plátna (px), nebo null (spotřebič, prázdno). */
export function boardAt3d(v: Viewer, c: Cabinet, x: number, y: number): string | null {
  const ids = new Set(c.boards.map((b) => b.id));
  const hit = v.pickAll(x, y).find((id) => ids.has(id) || isLegId(id) || partPickId(id));
  return hit ? (partPickId(hit) ?? hit) : null;
}

/** Dílec, panel nebo díl nejblíž k pozorovateli. */
function partAt3d(s: Session, v: Viewer, c: Cabinet, x: number, y: number): string | null {
  const ids = new Set(c.boards.map((b) => b.id));
  for (const id of v.pickAll(x, y)) {
    if (ids.has(id) || isLegId(id)) return id;
    const part = partPickId(id);
    if (part) return part;
    const it = flag('nabytek-menu') ? s.model.items[id] : undefined;
    const pick = it && itemPickId(s.model, it);
    if (pick) return pick;
  }
  return null;
}

/** Ovladače ukazatele velkého 3D: klik vybere dílec, tažení otáčí (řeší prohlížeč). */
export function usePick3d(s: Session, c: Cabinet, viewer: Viewer | null, on: boolean) {
  const at = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent) =>
      void (at.current = on && e.button === 0 ? { x: e.clientX, y: e.clientY } : null),
    onPointerUp: (e: PointerEvent) => {
      const a = at.current;
      at.current = null;
      if (!a || !viewer || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 4) return;
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      if (placeClick(s, c.id)) return;
      const id = partAt3d(s, viewer, c, e.clientX - r.left, e.clientY - r.top);
      if (paintClick(s, c.id, id)) return;
      // Dřív vybraná kóta by jinak dostala Delete místo dílce (v čele a řezu ji ruší klik sám).
      if (pickedDimOf(c.id)) pickDim(s, c.id, null);
      if (pickedAutoDimsOf(c.id).length) pickAutoDim(s, c.id, null);
      pickBoard(s, c.id, id, e.ctrlKey || e.shiftKey || e.metaKey);
    },
  };
}
