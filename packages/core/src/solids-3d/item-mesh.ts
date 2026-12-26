// Předměty ze sítě trojúhelníků ve 3D (navrh-3d-tvary T1): trojúhelníky, hladké normály a vyznačené hrany
// spočítá jádro (mesh/shade.ts) jednou na tvar, tady se jen spojí do tělesa barvy. Normály se drží u pole
// trojúhelníků: ořez rovinou nebo kvádrem vyrobí jiné pole, pro ně se spočítají znovu (normals.ts).
import type { CabinetSolid } from '../cabinet/solids.ts';
import type { Vec3 } from '../covering/frame.ts';
import { edges3d } from '../mesh/edges-3d.ts';
import { meshBuffers } from '../mesh/shade.ts';
import { keepItems, sameData } from './same-data.ts';
import type { Solid } from './solids.ts';

const NORMALS = new WeakMap<readonly number[], readonly number[]>();

export interface MeshPart {
  readonly mesh: number[];
  readonly edges: number[];
  readonly round: true;
  /** Zaoblené hrany (úsečka a dvě normály, 12 čísel) – kreslí je silueta podle pohledu. */
  readonly rounded?: number[];
  /** Body sítě schované v jiném dílu [x, y, z, …] – silueta se tam nekreslí. */
  readonly buried?: number[];
}

const sitesOf = (list: readonly CabinetSolid[], own: unknown) =>
  list.flatMap((x) => (x.mesh && x.mesh.local !== own ? [x.mesh.local] : []));

/** Trojice čísel převedené do modelu: body `point`, směry `dir`. */
function pushPlaced(out: number[], src: readonly number[], to: (i: number) => (v: Vec3) => Vec3) {
  for (let i = 0; i + 2 < src.length; i += 3) {
    const p = to(i / 3)({ x: src[i] as number, y: src[i + 1] as number, z: src[i + 2] as number });
    out.push(p.x, p.y, p.z);
  }
}

/**
 * Tělesa ze sítí jedné barvy: trojúhelníky a hrany v mm; null = žádné těleso ze sítě. Díly `xs` jsou jeden kus (hrany
 * spár mezi nimi nejsou vidět, `same` ho smí rozšířit), `hiding` = všechny neprůhledné díly předmětu.
 */
export function meshPart(
  xs: readonly CabinetSolid[],
  o: { readonly same?: readonly CabinetSolid[]; readonly hiding?: readonly CabinetSolid[] } = {},
): MeshPart | null {
  type Lists = Record<'mesh' | 'normals' | 'edges' | 'rounded' | 'buried', number[]>;
  const out: Lists = { mesh: [], normals: [], edges: [], rounded: [], buried: [] };
  for (const { mesh: own } of xs) {
    if (!own) continue;
    const { local, place } = own;
    const b = meshBuffers(local, place);
    for (const v of b.positions) out.mesh.push(v);
    for (const v of b.normals) out.normals.push(v);
    const e = edges3d(local, sitesOf(o.same ?? xs, local), sitesOf(o.hiding ?? xs, local));
    pushPlaced(out.edges, e.lines, () => place.point);
    pushPlaced(out.rounded, e.rounded, (i) => (i % 4 < 2 ? place.point : place.dir));
    for (const i of e.buried) {
      const p = place.point(local.points[i] as Vec3);
      out.buried.push(p.x, p.y, p.z);
    }
  }
  const { mesh, edges, rounded, buried } = out;
  if (!mesh.length) return null;
  NORMALS.set(mesh, out.normals);
  return {
    ...{ mesh, edges, round: true },
    ...(rounded.length && { rounded }),
    ...(buried.length && { buried }),
  };
}

/** Pole trojúhelníků s hotovými normálami (kování oken: window/hardware-solids.ts). */
export function withNormals(mesh: number[], normals: readonly number[]): number[] {
  NORMALS.set(mesh, normals);
  return mesh;
}

/** Hotové normály pole trojúhelníků; undefined = nemá je (jiné těleso nebo ořez). */
export const readyNormals = (mesh: readonly number[]): readonly number[] | undefined => NORMALS.get(mesh);

/**
 * Stejný tvar i stínování: pole trojúhelníků se můžou shodovat, a normály přesto lišit (jiné spojení vrcholů,
 * síť po ořezu, který nic neuřízl).
 */
export const sameMesh = (a: readonly number[], b: readonly number[]): boolean =>
  a === b || (sameData(a, b) && sameData(NORMALS.get(a), NORMALS.get(b)));

export const sameSolid = (a: Solid, b: Solid): boolean =>
  a === b || (sameData(a, b) && (!a.mesh || !b.mesh || sameMesh(a.mesh, b.mesh)));

/** Tělesa z původních objektů tam, kde se neliší tvarem, barvou ani stínováním. */
export const keepSolids = (old: readonly Solid[] | undefined, next: readonly Solid[]): readonly Solid[] =>
  keepItems(old, next, sameSolid);
