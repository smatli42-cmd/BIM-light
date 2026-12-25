// Řez hranicí zaměření do průvodce (navrh-teren 3.3, maketa PR3): okolí, pás napojení a zaměření v místě, kde se
// výšky geodeta liší od ČÚZK nejvíc. Jen obrázek, nic se neukládá.
import { gridsAtJtsk } from '../height.ts';
import type { JtskPoint, Terrain } from '../types.ts';
import { heightOf, isUsed, surveysOf } from './points.ts';
import { surveyTin, terrainMesh } from './surface.ts';

/** Kolik metrů řez ukazuje venku a uvnitř hranice. */
const [OUT, IN] = [20, 24];
/** Body do této vzdálenosti (m) se do řezu promítnou. */
const BESIDE = 0.4;

export interface EdgeSection {
  /** Vzdálenost od hranice (m): venku záporná, uvnitř kladná, a výška. */
  readonly ground: readonly (readonly [number, number])[];
  readonly surface: readonly (readonly [number, number])[];
  readonly points: readonly (readonly [number, number])[];
  /** Výškový rozdíl zaměření a ČÚZK na hranici (m). */
  readonly delta: number;
}

/** Směr řezu dovnitř: bodem zaměření, který leží nejblíž spojnici se středem, aby řez vedl měřenou výškou. */
function towards(points: readonly (readonly [number, number, number])[], o: JtskPoint, mid: JtskPoint): JtskPoint {
  const unit = (x: number, y: number): JtskPoint => [x / (Math.hypot(x, y) || 1), y / (Math.hypot(x, y) || 1)];
  const [mx, my] = unit(mid[0] - o[0], mid[1] - o[1]);
  let best: { u: JtskPoint; cos: number } = { u: [mx, my], cos: 0.7 };
  for (const [e, n] of points) {
    const far = Math.hypot(e - o[0], n - o[1]);
    if (far < 4 || far > IN) continue;
    const u = unit(e - o[0], n - o[1]);
    const cos = u[0] * mx + u[1] * my;
    if (cos > best.cos) best = { u, cos };
  }
  return best.u;
} // prettier-ignore

export function edgeSection(t: Terrain): EdgeSection | null {
  const [tin, mesh] = [surveyTin(t), terrainMesh(t)];
  if (!tin || !mesh) return null;
  let best: { at: JtskPoint; delta: number } | null = null;
  for (const [i] of tin.border) {
    const p = tin.points[i];
    const g = p && gridsAtJtsk(t, p[0], p[1]);
    if (!p || g === null || g === undefined) continue;
    if (!best || Math.abs(p[2] - g) > Math.abs(best.delta)) best = { at: [p[0], p[1]], delta: p[2] - g };
  }
  if (!best) return null;
  const n = tin.points.length;
  const mid = tin.points.reduce<JtskPoint>((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
  const { at: o, delta } = best;
  const [ux, uy] = towards(tin.points, o, mid);
  const at = (s: number): JtskPoint => [o[0] + ux * s, o[1] + uy * s];
  const line = (f: (e: number, n: number) => number | null) => {
    const out: [number, number][] = [];
    for (let s = -OUT; s <= IN + 1e-6; s += 0.25) {
      const z = f(...at(s));
      if (z !== null) out.push([s, z]);
    }
    return out;
  };
  const points = surveysOf(t).flatMap((src) =>
    src.points.filter(isUsed).flatMap((p): [number, number][] => {
      const [ex, ny] = [p.e - o[0], p.n - o[1]];
      const s = ex * ux + ny * uy;
      return Math.abs(ex * uy - ny * ux) < BESIDE && s > -0.01 && s <= IN ? [[s, heightOf(src, p.z)]] : [];
    }),
  );
  return {
    ground: line((e, k) => gridsAtJtsk(t, e, k)),
    surface: line((e, k) => mesh.heightAt(e, k)),
    points: points.sort((a, b) => a[0] - b[0]),
    delta,
  };
}
