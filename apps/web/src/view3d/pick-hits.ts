// Prvky pod kurzorem ve 3D okně i s bodem zásahu (mm, z absolutně nad ±0,000; Z nahoru): od nejbližšího,
// bez částí odříznutých rovinou řezu a prvků, které nejdou vybrat. Bod potřebují metody nástroje Trám
// ve 3D (strana pásku, místo výměny – připomínka uživatele 2026-11-29).
import { clipPlaneOf } from './cut-gizmo.ts';
import { MM } from './mesh.ts';
import type { Viewer } from './viewer.ts';

export interface Hit3D {
  readonly id: string;
  readonly point: { readonly x: number; readonly y: number; readonly z: number };
  /** Normála zasažené plochy sítě ve světě (Z nahoru), nebo null (čára). Plocha prvku pro přetažení povrchu. */
  readonly normal: { readonly x: number; readonly y: number; readonly z: number } | null;
}

export function pickHits(v: Viewer, x: number, y: number): Hit3D[] {
  const plane = v.cut.value ? clipPlaneOf(v.cut.value) : null;
  const ray = v.ray(x, y);
  return ray
    .intersectObjects(v.root.children, true)
    .flatMap((h) => {
      const id = (h.object.userData.elementId as string | undefined) ?? '';
      const cut = !plane || plane.distanceToPoint(h.point) >= -1e-4;
      const point = { x: h.point.x / MM, y: h.point.y / MM, z: h.point.z / MM };
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null;
      // Normála k pozorovateli: pořadí vrcholů trojúhelníků sítí není jednotné (oboustranné materiály).
      if (n && n.dot(ray.ray.direction) > 0) n.negate();
      const normal = n && { x: n.x, y: n.y, z: n.z };
      return id && cut && (!v.pickable || v.pickable(id)) ? [{ id, point, normal }] : [];
    });
}
