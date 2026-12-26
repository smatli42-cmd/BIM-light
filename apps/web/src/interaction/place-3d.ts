// Ruční umístění kusu ve 3D editoru skříně: paprsek kamery najde nejbližší přivrácenou plochu dílce, přichycení a klik
// jsou tytéž jako ve 2D (item-placer.ts). Náhled kreslí vrstva nad plátnem přes průmět kamery.
import { spotOnRay, type Face, type Id, type Vec2, type Vec3 } from '@bim-light/core';
import { Vector3 } from 'three';
import { placeToolOf } from '../session/item-place-tool.ts';
import type { Session } from '../session/session.ts';
import type { Viewer } from '../view3d/viewer.ts';
import { placeHover, PLACE_SNAP_PX } from './item-placer.ts';

const M = 0.001;

/** Průmět bodu projektu (mm) na plátno (px). */
export function onScreen3d(v: Viewer, p: Vec3): Vec2 {
  const q = new Vector3(p.x * M, p.y * M, p.z * M).project(v.camera);
  const { clientWidth: w, clientHeight: h } = v.canvas;
  return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * h };
}

/** Kolik mm odpovídá jednomu bodu obrazovky v daném místě. */
function mmPerPx(v: Viewer, p: Vec3): number {
  const right = new Vector3().setFromMatrixColumn(v.camera.matrixWorld, 0);
  const side = { x: p.x + right.x * 100, y: p.y + right.y * 100, z: p.z + right.z * 100 };
  const [a, b] = [onScreen3d(v, p), onScreen3d(v, side)];
  return 100 / Math.max(0.01, Math.hypot(b.x - a.x, b.y - a.y));
}

/** Místo pod bodem plátna; `faces` = strany dílců, které jsou vidět. */
export function spot3d(s: Session, v: Viewer, faces: readonly Face[], q: Vec2) {
  const { origin, direction } = v.ray(q.x, q.y).ray;
  const from = { x: origin.x / M, y: origin.y / M, z: origin.z / M };
  const hit = spotOnRay(s.model, faces, { from, dir: direction });
  if (!hit) return null;
  const { t, ...spot } = hit;
  const at = { x: from.x + direction.x * t, y: from.y + direction.y * t, z: from.z + direction.z * t };
  return { spot, mm: mmPerPx(v, at) };
}

/** Pohyb nad plátnem ukazuje náhled; vrací úklid. */
export function attachPlace3d(s: Session, id: Id, v: Viewer, faces: () => readonly Face[]): () => void {
  const el = v.canvas;
  const move = (e: PointerEvent) => {
    if (!placeToolOf(id) || e.buttons) return;
    const r = el.getBoundingClientRect();
    const hit = spot3d(s, v, faces(), { x: e.clientX - r.left, y: e.clientY - r.top });
    const tol = e.altKey ? 0 : (hit?.mm ?? 0) * PLACE_SNAP_PX;
    placeHover(s, id, hit && { spot: hit.spot, gap: null, tol });
  };
  const leave = () => placeHover(s, id, null);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
  };
}
