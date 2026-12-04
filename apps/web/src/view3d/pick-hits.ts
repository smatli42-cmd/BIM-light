// Prvky pod kurzorem ve 3D okně i s bodem zásahu (mm, z absolutně nad ±0,000; Z nahoru): od nejbližšího,
// bez částí odříznutých rovinou řezu a prvků, které nejdou vybrat. Bod potřebují metody nástroje Trám
// ve 3D (strana pásku, místo výměny – připomínka uživatele 2026-11-29).
import { clipPlaneOf } from './cut-gizmo.ts';
import { MM } from './mesh.ts';
import type { Viewer } from './viewer.ts';

export interface Hit3D {
  readonly id: string;
  readonly point: { readonly x: number; readonly y: number; readonly z: number };
}

export function pickHits(v: Viewer, x: number, y: number): Hit3D[] {
  const plane = v.cut.value ? clipPlaneOf(v.cut.value) : null;
  return v
    .ray(x, y)
    .intersectObjects(v.root.children, true)
    .flatMap((h) => {
      const id = (h.object.userData.elementId as string | undefined) ?? '';
      const cut = !plane || plane.distanceToPoint(h.point) >= -1e-4;
      const point = { x: h.point.x / MM, y: h.point.y / MM, z: h.point.z / MM };
      return id && cut && (!v.pickable || v.pickable(id)) ? [{ id, point }] : [];
    });
}
