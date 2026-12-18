// Spotřebič v pohledech editoru skříně (připomínka uživatele 2026-12-14, STAV-nabytek-spotrebice E3): klik na
// spotřebič vybere jeho přihrádku (a tím panel Spotřebič). Čelo: obálka těles spotřebiče na výkrese, řez
// totéž, půdorys obrys předmětu.
import { hostPath } from '../appliance/host.ts';
import type { Vec2 } from '../geometry/index.ts';
import { itemOutline } from '../item/frame.ts';
import { itemSolids } from '../item/solids.ts';
import type { Model } from '../model/types.ts';
import type { GridPath } from '../panel-grid/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { cabinetEditorSection, type CabinetEditorDrawing } from './editor-view.ts';
import type { Cabinet } from './types.ts';
import { slotOf } from '../item/mount-types.ts';

/** Přihrádka spotřebiče pod bodem `w` pohledu editoru; null = žádný spotřebič. */
export function editorApplianceAt(
  m: Model,
  c: Cabinet,
  view: CabinetEditorDrawing,
  w: Vec2,
  at?: number,
): GridPath | null {
  const hosted = Object.values(m.items ?? {}).filter((it) => slotOf(it)?.cabinetId === c.id);
  if (!hosted.length) return null;
  const f = view === 'plan' ? null : effectiveFrame(m.sectionPresets, cabinetEditorSection(m, c, view, at));
  for (const it of hosted) {
    const hit = f
      ? (() => {
          const pts = itemSolids(m, it).flatMap((x) => x.faces.flat());
          const us = pts.map((p) => toFrame(f, p).u);
          const zs = pts.map((p) => p.z);
          return (
            pts.length > 0 &&
            w.x >= Math.min(...us) &&
            w.x <= Math.max(...us) &&
            w.y >= Math.min(...zs) &&
            w.y <= Math.max(...zs)
          );
        })()
      : pointInPolygon(w, itemOutline(m, it));
    const host = slotOf(it);
    const path = hit && host ? hostPath(m, host) : null;
    if (path) return [...path];
  }
  return null;
}
