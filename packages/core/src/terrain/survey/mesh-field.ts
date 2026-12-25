// Síť terénu se zaměřením v souřadnicích stavby: povrch pro 3D (surface-3d.ts).
import { vec, type Vec2 } from '../../geometry/index.ts';
import type { Georeference } from '../../model/types.ts';
import { smoothNormal, type P3, type TerrainField } from '../field.ts';
import { toJtsk, toLocal, toLocalZ } from '../place.ts';
import type { TerrainMesh } from './mesh.ts';
import type { Point3 } from './tin.ts';

/** O kolik je oblast větší než síť (m): její strany pak bok zeminy nemají, ten dá skutečný okraj. */
const ROOM = 1;

export class MeshField implements TerrainField {
  private readonly triangle: readonly (readonly [P3, P3, P3])[];
  readonly corners: Vec2[];
  readonly rim: readonly (readonly [Vec2, Vec2])[];

  constructor(
    private readonly mesh: TerrainMesh,
    private readonly g: Georeference,
  ) {
    const at = ([e, n, z]: Point3): P3 => {
      const p = toLocal(g, [e, n]);
      return [p.x, p.y, toLocalZ(g, z)];
    };
    const flat = (p: Point3) => toLocal(g, [p[0], p[1]]);
    this.triangle = mesh.triangles.map(([a, b, c]) => [at(a), at(b), at(c)] as const);
    const { x0, y0, x1, y1 } = mesh.box;
    const ring = [[x0 - ROOM, y0 - ROOM], [x1 + ROOM, y0 - ROOM], [x1 + ROOM, y1 + ROOM], [x0 - ROOM, y1 + ROOM]] as const; // prettier-ignore
    this.corners = mesh.triangles.length ? ring.map((p) => toLocal(g, p)) : [];
    this.rim = mesh.border.map(([a, b]) => [flat(a), flat(b)] as const);
  }

  *triangles(region: readonly Vec2[]): Generator<readonly [P3, P3, P3]> {
    const [xs, ys] = [region.map((p) => p.x), region.map((p) => p.y)];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    for (const t of this.triangle) {
      const [a, b, c] = t;
      if (Math.max(a[0], b[0], c[0]) < x0 || Math.min(a[0], b[0], c[0]) > x1) continue;
      if (Math.max(a[1], b[1], c[1]) < y0 || Math.min(a[1], b[1], c[1]) > y1) continue;
      yield t;
    }
  }

  height(p: Vec2): number {
    const z = this.mesh.heightAt(...toJtsk(this.g, p));
    return z === null ? NaN : toLocalZ(this.g, z);
  }

  normal(p: Vec2): P3 {
    return smoothNormal((q) => this.height(q), vec(p.x, p.y), this.mesh.step * 1000);
  }

  breaks(a: Vec2, b: Vec2): number[] {
    return this.mesh.breaks(toJtsk(this.g, a), toJtsk(this.g, b));
  }
}
