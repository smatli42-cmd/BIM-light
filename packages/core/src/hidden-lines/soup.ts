// Trojúhelníky všech těles v jedné tabulce (typovaná pole): průmět, rovina hloubky, normála, těleso, řezná plocha.
import type { LineBody, LineScene, Projector } from './types.ts';

/** Trojúhelník užší než tohle (jednotky kresby) nic nezakrývá – dívá se na něj hranou. */
const THIN = 1e-4;
/** Plocha leží v rovině řezu (mm). */
const ON_PLANE = 0.05;

export interface Soup {
  readonly count: number;
  /** Průmět vrcholů: x, y ×3 (6 čísel), proti směru hodin. */
  readonly xy: Float64Array;
  /** Hloubka v kresbě: d = g0 + g1·x + g2·y. */
  readonly depth: Float64Array;
  readonly dmin: Float64Array;
  readonly dmax: Float64Array;
  /** Rovina v prostoru: jednotková normála a posun (n · p = w), mm. */
  readonly plane: Float64Array;
  readonly body: Int32Array;
  readonly cut: Uint8Array;
  /** 0 = zakrývá, 1 = průhledné, 2 = povrch na líci. */
  readonly kind: Uint8Array;
}

/** Rostoucí tabulka čísel. */
class Rows {
  data: Float64Array;
  length = 0;
  constructor(size: number) {
    this.data = new Float64Array(size);
  }
  push(...v: number[]) {
    if (this.length + v.length > this.data.length) {
      const next = new Float64Array(this.data.length * 2 + v.length);
      next.set(this.data);
      this.data = next;
    }
    for (const x of v) this.data[this.length++] = x;
  }
}

/** Část trojúhelníku před kamerou (perspektiva): 0, 3 nebo 4 vrcholy. */
export function nearPolygon(p: Projector, v: readonly number[]): readonly number[] {
  const f = [0, 3, 6].map((i) => p.front(v[i] as number, v[i + 1] as number, v[i + 2] as number) - p.near);
  if (f.every((x) => x >= 0)) return v;
  const out: number[] = [];
  for (let k = 0; k < 3; k++) {
    const m = (k + 1) % 3;
    const [a, b] = [f[k] as number, f[m] as number];
    if (a >= 0) out.push(v[3 * k] as number, v[3 * k + 1] as number, v[3 * k + 2] as number);
    if (a >= 0 === b >= 0) continue;
    const t = a / (a - b);
    for (let c = 0; c < 3; c++) out.push((v[3 * k + c] as number) * (1 - t) + (v[3 * m + c] as number) * t);
  }
  return out;
}

/** Normála a posun roviny trojúhelníku; null = bez plochy. */
export function planeOf(m: readonly number[], i: number): [number, number, number, number] | null {
  const [x, y, z] = [m[i] as number, m[i + 1] as number, m[i + 2] as number];
  const [ux, uy, uz] = [(m[i + 3] as number) - x, (m[i + 4] as number) - y, (m[i + 5] as number) - z];
  const [wx, wy, wz] = [(m[i + 6] as number) - x, (m[i + 7] as number) - y, (m[i + 8] as number) - z];
  const [a, b, c] = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
  const l = Math.hypot(a, b, c);
  if (l < 1e-6) return null;
  return [a / l, b / l, c / l, (a * x + b * y + c * z) / l];
}

/** Leží rovina plochy v některé rovině řezu? */
function inCut(scene: LineScene, [a, b, c, w]: readonly [number, number, number, number]): boolean {
  return scene.planes.some(({ origin: o, normal: n }) => {
    const l = Math.hypot(n.x, n.y, n.z) || 1;
    const cos = (a * n.x + b * n.y + c * n.z) / l;
    return Math.abs(cos) > 1 - 1e-6 && Math.abs(a * o.x + b * o.y + c * o.z - w) < ON_PLANE;
  });
}

const kindOf = (b: LineBody) => (b.sheet ? 2 : b.clear ? 1 : 0);
const q = new Float64Array(9);

export function buildSoup(scene: LineScene): Soup {
  const guess = scene.bodies.reduce((s, b) => s + b.mesh.length / 9, 0) + 16;
  const [flat, info] = [new Rows(guess * 6), new Rows(guess * 12)];
  const tri = (b: number, plane: readonly [number, number, number, number], cut: boolean) => {
    const [ax, ay, ad] = [q[0] as number, q[1] as number, q[2] as number];
    const [bx, by, bd] = [q[3] as number, q[4] as number, q[5] as number];
    const [cx, cy, cd] = [q[6] as number, q[7] as number, q[8] as number];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const long = Math.max(
      Math.hypot(bx - ax, by - ay),
      Math.hypot(cx - ax, cy - ay),
      Math.hypot(cx - bx, cy - by),
    );
    if (Math.abs(area) < THIN * long) return;
    const g1 = ((bd - ad) * (cy - ay) - (cd - ad) * (by - ay)) / area;
    const g2 = ((cd - ad) * (bx - ax) - (bd - ad) * (cx - ax)) / area;
    if (area > 0) flat.push(ax, ay, bx, by, cx, cy);
    else flat.push(ax, ay, cx, cy, bx, by);
    const near = Math.min(ad, bd, cd);
    info.push(ad - g1 * ax - g2 * ay, g1, g2, near, Math.max(ad, bd, cd), ...plane, b, cut ? 1 : 0);
    info.push(kindOf(scene.bodies[b] as LineBody));
  };
  scene.bodies.forEach((body, b) => {
    for (let i = 0; i + 8 < body.mesh.length; i += 9) {
      const plane = planeOf(body.mesh, i);
      if (!plane) continue;
      const cut = inCut(scene, plane);
      const v = nearPolygon(scene.projector, body.mesh.slice(i, i + 9));
      for (let k = 3; k + 5 < v.length; k += 3) {
        const at = (from: number, to: number) =>
          scene.projector.put(v[from] as number, v[from + 1] as number, v[from + 2] as number, q, to);
        at(0, 0);
        at(k, 3);
        at(k + 3, 6);
        tri(b, plane, cut);
      }
    }
  });
  return columns(flat, info);
}

/** Tabulka po sloupcích. */
function columns(flat: Rows, info: Rows): Soup {
  const n = flat.length / 6;
  const pick = (from: number, size: number) => {
    const out = new Float64Array(n * size);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < size; k++) out[i * size + k] = info.data[i * 12 + from + k] as number;
    return out;
  };
  return {
    count: n,
    xy: flat.data.subarray(0, flat.length),
    depth: pick(0, 3),
    dmin: pick(3, 1),
    dmax: pick(4, 1),
    plane: pick(5, 4),
    body: Int32Array.from(pick(9, 1)),
    cut: Uint8Array.from(pick(10, 1)),
    kind: Uint8Array.from(pick(11, 1)),
  };
}
