// Digestoř jako samostatný předmět (připomínka uživatele 2026-12-14, STAV-nabytek-spotrebice P3): výchozí
// spodek 650 mm nad pracovní deskou, která leží pod středem digestoře, jinak výška ze šablony (1 500 mm
// nad podlahou). S deskou ani s varnou deskou se neváže – výška se pak mění jen v info boxu.
import { insideRing } from '../covering/clip-line.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWorktops, worktopGeometry } from '../worktop/geometry.ts';

/** Odstup spodku digestoře nad pracovní / varnou deskou (mm). */
export const HOOD_CLEARANCE = 650;

/**
 * Výška spodku digestoře nad podlahou: nad pracovní deskou pod středem (bod = střed zadní hrany, natočení
 * čela, hloubka) odstup 650 mm, jinak null (platí výška šablony).
 */
export function hoodElevation(
  m: Model,
  storeyId: Id,
  point: Vec2,
  rotation: number,
  depth: number,
): number | null {
  const a = (rotation * Math.PI) / 180;
  const mid = { x: point.x + (Math.sin(a) * depth) / 2, y: point.y - (Math.cos(a) * depth) / 2 };
  let top: number | null = null;
  for (const w of allWorktops(m)) {
    if (w.storeyId !== storeyId) continue;
    const g = worktopGeometry(m, w);
    if (g?.outline.some((o) => insideRing(mid, o.outer)) && (top === null || g.z1 > top)) top = g.z1;
  }
  return top === null ? null : top + HOOD_CLEARANCE - (m.storeys[storeyId]?.elevation ?? 0);
}
