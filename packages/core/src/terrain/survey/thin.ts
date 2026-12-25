// Ředění příliš hustého zaměření (navrh-teren kap. 5): v rovných místech vynechá body, které okolí určí do 2 cm.
import type { SurveyPoint } from '../survey-types.ts';
import { TerrainMesh, type MeshTriangle } from './mesh.ts';
import { isUsed, MAX_SURVEY_POINTS } from './points.ts';
import { buildTin, type Point3 } from './tin.ts';

const DEVIATION = 0.02;

/** Zředí body pod strop; null = ani tak se nevejdou. */
export function thinned(points: readonly SurveyPoint[], max = MAX_SURVEY_POINTS): SurveyPoint[] | null {
  let kept = [...points];
  for (let round = 0; kept.length > max && round < 8; round++) {
    const base = kept.filter((p, i) => (i + round) % 2 === 0 || !isUsed(p) || p.checked);
    const tin = buildTin(
      base.filter(isUsed).map((p): Point3 => [p.e, p.n, p.z]),
      1e9,
    );
    if (!tin) return null;
    const mesh = new TerrainMesh(tin.triangles.map((t) => t.map((i) => tin.points[i] as Point3) as unknown as MeshTriangle), 0, 1); // prettier-ignore
    const stay = new Set(base);
    let room = kept.length - max;
    const next = kept.filter((p) => {
      if (stay.has(p) || room <= 0) return true;
      const z = mesh.heightAt(p.e, p.n);
      if (z === null || Math.abs(z - (p.z as number)) > DEVIATION) return true;
      room--;
      return false;
    });
    if (next.length === kept.length && round > 1) return null;
    kept = next;
  }
  return kept.length > max ? null : kept;
}
