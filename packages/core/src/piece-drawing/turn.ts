// Pohled shora a vodorovný řez kusu: tělesa se překlopí tak, že svislá osa výkresu je hloubka kusu a do hloubky
// pohledu jde výška dolů. Řez, průmět, zakrývání, skryté hrany i kóty pak počítá stejný kód jako u čela a boku.
import type { Vec3 } from '../covering/frame.ts';
import { movedDecal, type Decal } from '../cabinet/graphic-decals.ts';
import { placedMesh } from '../item/mesh-place.ts';
import type { MeshPlacement, TriMesh } from '../mesh/index.ts';
import type { SectionFrame } from '../section/frame.ts';

interface Turnable {
  readonly faces: readonly (readonly Vec3[])[];
  readonly bulk?: readonly (readonly Vec3[])[] | null;
  readonly creases?: readonly { readonly points: readonly Vec3[]; readonly out: Vec3 }[];
  readonly decals?: readonly Decal[];
  readonly mesh?: { readonly local: TriMesh; readonly place: MeshPlacement };
}

const frameKey = (f: SectionFrame) =>
  [f.origin.x, f.origin.y, f.look.x, f.look.y, f.right.x, f.right.y, f.turn].join();

/** Bod modelu na místě, kde ho uvidí překlopený výkres. */
export function turnPoint(f: SectionFrame, p: Vec3): Vec3 {
  if (f.turn === undefined) return p;
  const [vx, vy] = [p.x - f.origin.x, p.y - f.origin.y];
  const u = vx * f.right.x + vy * f.right.y;
  const down = f.turn - p.z;
  return {
    x: f.origin.x + f.right.x * u + f.look.x * down,
    y: f.origin.y + f.right.y * u + f.look.y * down,
    z: vx * f.look.x + vy * f.look.y,
  };
}

function turnDir(f: SectionFrame, v: Vec3): Vec3 {
  const u = v.x * f.right.x + v.y * f.right.y;
  return {
    x: f.right.x * u - f.look.x * v.z,
    y: f.right.y * u - f.look.y * v.z,
    z: v.x * f.look.x + v.y * f.look.y,
  };
}

const turned = new WeakMap<object, { readonly key: string; readonly solid: unknown }>();

function turnOne<T extends Turnable>(f: SectionFrame, key: string, x: T): T {
  const old = turned.get(x);
  if (old?.key === key) return old.solid as T;
  const pts = (ps: readonly Vec3[]) => ps.map((p) => turnPoint(f, p));
  const solid: T = {
    ...x,
    faces: x.faces.map(pts),
    ...(x.bulk && { bulk: x.bulk.map(pts) }),
    ...(x.creases && { creases: x.creases.map((e) => ({ points: pts(e.points), out: turnDir(f, e.out) })) }),
    ...(x.decals && { decals: x.decals.map((d) => movedDecal(d, (p) => turnPoint(f, p))) }),
    ...(x.mesh && {
      mesh: {
        local: placedMesh(x.mesh.local, x.mesh.place),
        place: { key, point: (p: Vec3) => turnPoint(f, p), dir: (v: Vec3) => turnDir(f, v), mirror: false },
      },
    }),
  };
  turned.set(x, { key, solid });
  return solid;
}

/** Tělesa pro výkres: u čela, boku a svislého řezu beze změny, u pohledu shora překlopená. */
export function sheetSolids<T extends Turnable>(f: SectionFrame, xs: readonly T[]): readonly T[] {
  if (f.turn === undefined) return xs;
  const key = frameKey(f);
  return xs.map((x) => turnOne(f, key, x));
}
