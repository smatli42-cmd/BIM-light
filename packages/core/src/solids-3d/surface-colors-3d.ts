// Barva ploch ve 3D podle povrchu (navrh-povrchove-srafy Rozhodl Code 23): těleso vrstvy bere barvu
// výchozího povrchu materiálu, přetřená plocha prvku dostane tenkou plochu v barvě svého povrchu 1 mm před
// lícem (jako povrchy místností, sheets-mesh.ts). Plochy jsou z už oříznutých těles, takže platí kvádr i řez.
// Barvu pravidla grafiky nebo režimu Zobrazit skryté (jiná než barva materiálu) nechá být. Za přepínačem.
import type { Model } from '../model/types.ts';
import { materialAppearanceColor, paintedFaceColors3d, planeOfFace } from '../surface-pattern/color-3d.ts';
import { type Face3, type Plane3, planeAxes } from '../surface-pattern/mesh.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import { solidFaces } from './solid-faces.ts';
import type { Solid } from './solids.ts';
import type { Sheet } from './surface-sheets.ts';

/** Odsazení plochy přetření před líc (mm) – jako povrchy místností. */
const LIFT = 1;

/** Tělesa s barvou výchozího povrchu materiálu (jen kde těleso nese barvu materiálu). */
export function surfaceColorSolids(model: Model, solids: readonly Solid[]): Solid[] {
  return solids.map((s) => {
    const own = s.materialId ? model.materials[s.materialId]?.color : undefined;
    const look = own === s.color ? materialAppearanceColor(model, s.materialId) : null;
    return look ? { ...s, color: look } : s;
  });
}

const dot = (a: Face3['outer'][number], b: Plane3['n']) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Trojúhelníky plochy v prostoru, lícem po normále roviny, posunuté o LIFT. */
function triangles(f: Face3, plane: Plane3, out: number[]) {
  const { eu, ev } = planeAxes(plane.n);
  const to2 = (p: Face3['outer'][number]) => ({ x: dot(p, eu), y: dot(p, ev) });
  const all = [...f.outer, ...(f.holes ?? []).flat()];
  const pts = all.map(to2);
  const tris = triangulateShape(
    f.outer.map(to2),
    (f.holes ?? []).map((h) => h.map(to2)),
  );
  const n = plane.n;
  const at = (i: number) => {
    const p = all[i];
    return p ? [p.x + n.x * LIFT, p.y + n.y * LIFT, p.z + n.z * LIFT] : [0, 0, 0];
  };
  for (const [a = 0, b = 0, c = 0] of tris) {
    const [pa, pb, pc] = [pts[a], pts[b], pts[c]];
    if (!pa || !pb || !pc) continue;
    // Osy u, v a normála tvoří pravotočivou soustavu: kladná plocha v (u, v) = líc po normále.
    const ccw = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x) > 0;
    out.push(...at(a), ...(ccw ? [...at(b), ...at(c)] : [...at(c), ...at(b)]));
  }
}

/** Plochy přetření těles 3D okna: jedna na prvek a barvu povrchu. */
export function paintedFaceSheets(model: Model, solids: readonly Solid[]): Sheet[] {
  const out = new Map<string, Sheet & { positions: number[] }>();
  for (const s of solids) {
    const colorOf = paintedFaceColors3d(model, s.elementId, s.materialId);
    if (!colorOf) continue;
    for (const f of solidFaces(s)) {
      const plane = planeOfFace(f);
      const color = plane && colorOf(plane);
      if (!plane || !color || color === s.color) continue;
      const id = `paint:${s.elementId}|${color}`;
      const sheet = out.get(id) ?? { id, roomId: s.elementId, color, opacity: s.opacity, positions: [] };
      triangles(f, plane, sheet.positions);
      out.set(id, sheet);
    }
  }
  return [...out.values()].filter((s) => s.positions.length);
}
