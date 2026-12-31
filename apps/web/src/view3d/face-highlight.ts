// Zvýraznění plochy prvku ve 3D při přetažení povrchu (navrh-povrchove-srafy 4.7, Rozhodl Code 22; jako
// Archicad Surface Painter a Revit Paint): průsvitná výplň a obrys plochy (bez otvorů) těsně před lícem.
// Geometrie plochy je z jádra (elementFaces / faceAt), tady jen trojúhelníky pro three.js.
import { facePoint, type ElementFace, type Vec2 } from '@bim-light/core';
import {
  BufferGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  type Material,
  Mesh,
  MeshBasicMaterial,
  ShapeUtils,
  Vector2,
} from 'three';
import { disposeGroup, MM } from './mesh.ts';
import type { Viewer } from './viewer.ts';

/** Odsazení zvýraznění před líc (mm), ať se nepere s plochou sítě. */
const LIFT = 6;

/** Plocha v prostoru: líc prvku nebo strana kaslíku. */
type Plate = Pick<ElementFace, 'origin' | 'eu' | 'ev' | 'n' | 'region'>;

const lifted = (f: Plate, p: Vec2): number[] => {
  const q = facePoint(f, p);
  return [(q.x + f.n.x * LIFT) * MM, (q.y + f.n.y * LIFT) * MM, (q.z + f.n.z * LIFT) * MM];
};

function fill(f: Plate): number[] {
  return f.region.flatMap((r) => {
    const outer = r.outer.map((p) => new Vector2(p.x, p.y));
    const holes = r.holes.map((h) => h.map((p) => new Vector2(p.x, p.y)));
    const all = [...r.outer, ...r.holes.flat()];
    return ShapeUtils.triangulateShape(outer, holes).flatMap((t) =>
      t.flatMap((i) => (all[i] ? lifted(f, all[i]) : [])),
    );
  });
}

function outline(f: Plate): number[] {
  return f.region.flatMap((r) =>
    [r.outer, ...r.holes].flatMap((ring) =>
      ring.flatMap((p, i) => [...lifted(f, p), ...lifted(f, ring[(i + 1) % ring.length] ?? p)]),
    ),
  );
}

const geometry = (pos: number[]) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  return g;
};

/** Uvolní zvýraznění bez překreslení (i při zavírání okna, kdy už se nekreslí). */
export function clearFaces(v: Viewer) {
  v.overlay.traverse((o) => ((o as { material?: Material }).material as Material | undefined)?.dispose());
  disposeGroup(v.overlay);
  v.overlay.clear();
}

/** Ukáže zvýraznění ploch (prázdné pole = schovat) barvou `color`; `through` = i za jinými prvky. */
export function showFaces(v: Viewer, faces: readonly Plate[], color: string, through = false) {
  clearFaces(v);
  for (const f of faces) {
    const tint = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      depthTest: !through,
    });
    const line = new LineBasicMaterial({ color, depthTest: !through });
    const mesh = new Mesh(geometry(fill(f)), tint);
    const edges = new LineSegments(geometry(outline(f)), line);
    edges.renderOrder = 10;
    v.overlay.add(mesh, edges);
  }
  v.render();
}
