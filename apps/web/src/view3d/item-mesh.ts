// Předměty ze sítě trojúhelníků ve 3D (navrh-3d-tvary T1): trojúhelníky, hladké normály a vyznačené hrany
// spočítá jádro (mesh/shade.ts) jednou na tvar, tady se jen spojí do tělesa barvy. Normály se drží u pole
// trojúhelníků: ořez rovinou nebo kvádrem vyrobí jiné pole, pro ně se spočítají znovu (normals.ts).
import { meshBuffers, type ItemSolid } from '@bim-light/core';
import { Float32BufferAttribute, type BufferGeometry } from 'three';
import { keepItems, sameData } from './same-data.ts';
import type { Solid } from './solids.ts';

const NORMALS = new WeakMap<readonly number[], readonly number[]>();

/** Tělesa ze sítí jedné barvy: trojúhelníky a hrany v mm; null = žádné těleso ze sítě. */
export function meshPart(xs: readonly ItemSolid[]): { mesh: number[]; edges: number[]; round: true } | null {
  const mesh: number[] = [];
  const normals: number[] = [];
  const edges: number[] = [];
  for (const { mesh: own } of xs) {
    if (!own) continue;
    const b = meshBuffers(own.local, own.place);
    for (const v of b.positions) mesh.push(v);
    for (const v of b.normals) normals.push(v);
    for (const v of b.edges) edges.push(v);
  }
  if (!mesh.length) return null;
  NORMALS.set(mesh, normals);
  return { mesh, edges, round: true };
}

/** Doplní hotové normály; false = pole trojúhelníků je nemá (jiné těleso nebo ořez). */
export function addReadyNormals(geo: BufferGeometry, mesh: readonly number[]): boolean {
  const normals = NORMALS.get(mesh);
  if (!normals) return false;
  geo.setAttribute('normal', new Float32BufferAttribute([...normals], 3));
  return true;
}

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
