// Díly tvaru předmětu na jiném místě nebo otočené (položený a otočený panel, pole v řadě): tělesa se převedou bod po
// bodu, údaje čalounění a role zůstanou.
import type { Vec3 } from '../covering/frame.ts';
import type { PartSolid } from '../item-template/parts.ts';
import { mapMesh, pointsBox, type TriMesh } from '../mesh/index.ts';
import { prismsOf } from './shape-solids.ts';
import type { ItemBox } from './types.ts';

type Move = (p: Vec3) => Vec3;

function turnedBox(b: ItemBox, to: Move, mesh: (m: TriMesh) => TriMesh): ItemBox {
  const pieces = b.mesh ? undefined : prismsOf(b).map((p) => ({ a: p.a.map(to), b: p.b.map(to) }));
  const own = b.mesh && mesh(b.mesh);
  const pts = own?.points ?? pieces?.flatMap((p) => [...p.a, ...p.b]) ?? [];
  const { round: _r, ...rest } = b;
  return {
    ...rest,
    ...(pts.length && pointsBox(pts)),
    ...(pieces && { pieces }),
    ...(own && { mesh: own }),
    ...(b.skin && { skin: mesh(b.skin) }),
    ...(b.cord && { cord: { line: b.cord.line.map(to), on: mesh(b.cord.on) } }),
  };
}

/** Převod dílů jednoho tvaru; díly drží společné sítě (lem na potahu), stejná síť se převede jednou. */
export function boxMover(to: Move): (b: ItemBox) => ItemBox {
  const done = new Map<TriMesh, TriMesh>();
  const mesh = (m: TriMesh) => {
    const out = done.get(m) ?? mapMesh(m, to);
    done.set(m, out);
    return out;
  };
  return (b) => turnedBox(b, to, mesh);
}

/** Těleso pro generovanou půdorysnou značku. */
export const planSolid = (b: ItemBox, i: number): PartSolid => ({
  ...{ part: `${b.role}:${i}`, name: b.name ?? b.role, role: b.role },
  ...{ x: b.x, y: b.y, z: b.z, dx: b.dx, dy: b.dy, dz: b.dz, r: 0, cut: false },
  ...(b.pieces && { kind: 'extrusion' as const, pieces: b.pieces }),
  ...(b.mesh && { mesh: b.mesh }),
  ...(b.inside && { inside: b.inside }),
  ...(b.cord && { cord: b.cord }),
});
