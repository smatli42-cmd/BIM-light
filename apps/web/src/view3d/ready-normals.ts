// Hladké normály předmětů ze sítě spočítá jádro (solids-3d/item-mesh.ts); tady se jen dají na síť pro kartu.
import { readyNormals } from '@bim-light/core/solids-3d';
import { Float32BufferAttribute, type BufferGeometry } from 'three';

/** Doplní hotové normály; false = pole trojúhelníků je nemá (jiné těleso nebo ořez). */
export function addReadyNormals(geo: BufferGeometry, mesh: readonly number[]): boolean {
  const normals = readyNormals(mesh);
  if (!normals) return false;
  geo.setAttribute('normal', new Float32BufferAttribute([...normals], 3));
  return true;
}
