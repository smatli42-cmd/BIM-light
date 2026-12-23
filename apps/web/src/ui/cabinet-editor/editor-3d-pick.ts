// Výběr dílce ve 3D pohledu editoru skříně (připomínka uživatele k náhledu A1 2026-12-15 / 2, přepínač
// atyp-a1): krátký klik (do 4 px, jinak otáčení) vybere dílec pod kurzorem stejně jako klik v čele, řezu
// a půdorysu – paprsek prohlížeče jako ve 3D okně projektu (Viewer.pickAll), Ctrl / Shift přidá nebo ubere,
// klik mimo dílce výběr zruší. Panel dílce a Delete jdou přes společný výběr (session/cabinet-board.ts).
import { isLegId, type Cabinet } from '@bim-light/core';
import { useRef } from 'preact/hooks';
import { pickAutoDim, pickedAutoDimsOf } from '../../session/cabinet-auto-dims.ts';
import { pickDim, pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { pickBoard } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import type { Viewer } from '../../view3d/viewer.ts';

/** Dílec skříně pod bodem plátna (px), nebo null (spotřebič, prázdno). */
export function boardAt3d(v: Viewer, c: Cabinet, x: number, y: number): string | null {
  const ids = new Set(c.boards.map((b) => b.id));
  return v.pickAll(x, y).find((id) => ids.has(id) || isLegId(id)) ?? null;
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
      const id = boardAt3d(viewer, c, e.clientX - r.left, e.clientY - r.top);
      // Dřív vybraná kóta by jinak dostala Delete místo dílce (v čele a řezu ji ruší klik sám).
      if (pickedDimOf(c.id)) pickDim(s, c.id, null);
      if (pickedAutoDimsOf(c.id).length) pickAutoDim(s, c.id, null);
      pickBoard(s, c.id, id, e.ctrlKey || e.shiftKey || e.metaKey);
    },
  };
}
