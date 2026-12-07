// Sítě povrchů místností (view3d/surface-sheets.ts): jedna síť na plochu, materiál podle barvy
// a průhlednosti (sdílený s tělesy, takže platí i rovina řezu). Barvy povrchů jen v režimu Materiály –
// bílý model, skica, skryté hrany a čárový je nekreslí. Plochy nejdou vybrat kliknutím (výběr trefí stěnu).
import { BufferGeometry, Float32BufferAttribute, Group, LineSegments, Mesh } from 'three';
import type { RenderMode3d } from '@bim-light/core';
import type { JointLines } from './joint-lines.ts';
import { MM, type Materials } from './mesh.ts';
import type { Sheet } from './surface-sheets.ts';

export function buildSheets(sheets: readonly Sheet[], mats: Materials): Group {
  const g = new Group();
  if (mats.look.mode !== 'materials') return g;
  for (const s of sheets) {
    const geo = new BufferGeometry();
    geo.setAttribute(
      'position',
      new Float32BufferAttribute(
        s.positions.map((v) => v * MM),
        3,
      ),
    );
    geo.computeVertexNormals();
    const mesh = new Mesh(geo, mats.face(s.color, s.opacity, true));
    mesh.userData = { sheet: s.id, roomId: s.roomId };
    mesh.receiveShadow = mats.look.shadows;
    g.add(mesh);
  }
  g.userData = { sheets: true };
  return g;
}

/** Režimy se spárami: materiály, bílý model, skryté hrany (Revit kreslí modelové šrafy i ve skrytých
 *  čarách); čárový by spáry ukazoval i skrz stěny a skica má vlastní kreslené hrany. */
export const JOINT_MODES: readonly RenderMode3d[] = ['materials', 'white', 'hidden-lines'];

/** Spáry obkladů a dlažeb: jedna síť úseček na plochu (view3d/joint-lines.ts), nejdou vybrat kliknutím. */
export function buildJoints(joints: readonly JointLines[], mats: Materials): Group {
  const g = new Group();
  g.userData = { joints: true };
  if (!JOINT_MODES.includes(mats.look.mode)) return g;
  for (const j of joints) {
    const geo = new BufferGeometry();
    geo.setAttribute(
      'position',
      new Float32BufferAttribute(
        Float32Array.from(j.positions, (v) => v * MM),
        3,
      ),
    );
    const lines = new LineSegments(geo, mats.joint(j.color));
    lines.userData = { joint: j.id, roomId: j.roomId, count: j.count };
    lines.raycast = () => {};
    g.add(lines);
  }
  return g;
}
