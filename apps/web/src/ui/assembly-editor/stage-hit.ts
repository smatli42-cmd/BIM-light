// Co je pod myší ve velkém pohledu editoru sestavy (AssemblyStage, okno výběru stage-box.tsx).
import type { AssemblyView, AssemblyWorktop, Id } from '@bim-light/core';
import { flat, shown, type AssemblyViewKind } from './assembly-pics.tsx';
import { worktopAt } from './worktop-pics.tsx';

/** Přirážka plochy obrysu kusu za čelem (rameno T z boku), aby vyhrál kus kreslený čelem. */
const BIG = 1e15;

/** Kus / díl / deska pod bodem (mm v rovině pohledu); nejmenší obálka vyhrává (tenký díl přes kusy).
 *  `many` (Ctrl / Shift): v půdorysu přednost kusům pod deskou, deska až mimo kusy. */
export function hit(
  v: AssemblyView,
  wt: readonly AssemblyWorktop[],
  kind: AssemblyViewKind,
  cut: number | null,
  x: number,
  z: number,
  many = false,
): Id | null {
  // Půdorys: deska leží nahoře, klik na ni vybere desku (kusy pod ní z panelu, z čela nebo s Ctrl / Shift).
  const top = worktopAt(wt, kind, cut, x, z);
  if (top && kind === 'plan' && !many) return top.id;
  // V čele má přednost kus kreslený čelem (se štítkem) před obrysem kusu za ním (zadní řada), pak nejmenší.
  let best: { id: Id; area: number } | null = kind === 'plan' ? null : top;
  for (const q of shown(v, kind, cut)) {
    const r = flat(q.box, kind);
    if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
    const behind = kind === 'front' && !q.along ? BIG : 0;
    const area = behind + (r.x1 - r.x0) * (r.z1 - r.z0);
    if (!best || area < best.area) best = { id: q.id, area };
  }
  return best?.id ?? top?.id ?? null;
}
