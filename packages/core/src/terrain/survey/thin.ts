// Ředění příliš hustého zaměření (navrh-teren kap. 5): v rovných místech vynechá body, které okolí určí do 2 cm.
import type { SurveyPoint } from '../survey-types.ts';
import { TerrainMesh, type MeshTriangle } from './mesh.ts';
import { isUsed, MAX_SURVEY_POINTS } from './points.ts';
import { buildTin, type Point3 } from './tin.ts';

const DEVIATION = 0.02;

const meshOf = (points: readonly SurveyPoint[]): TerrainMesh | null => {
  const tin = buildTin(points.filter(isUsed).map((p): Point3 => [p.e, p.n, p.z]), 1e9);
  return tin && new TerrainMesh(tin.triangles.map((t) => t.map((i) => tin.points[i] as Point3) as unknown as MeshTriangle), 0, 1);
}; // prettier-ignore

const off = (mesh: TerrainMesh, p: SurveyPoint) => {
  const z = mesh.heightAt(p.e, p.n);
  return z === null || Math.abs(z - (p.z as number)) > DEVIATION;
};

/** Vrátí vynechané body, které by síť bez nich minula o víc než povolenou odchylku. */
function mended(all: readonly SurveyPoint[], kept: ReadonlySet<SurveyPoint>): Set<SurveyPoint> | null {
  const out = new Set(kept);
  for (;;) {
    const mesh = meshOf([...out]);
    if (!mesh) return null;
    const back = all.filter((p) => !out.has(p) && off(mesh, p));
    if (!back.length) return out;
    for (const p of back) out.add(p);
  }
}

/** Zředí body pod strop, body na hranách (`keep`) nikdy; null = ani tak se nevejdou. Odchylka se měří vždy proti všem bodům ze souboru. */
export function thinned(
  points: readonly SurveyPoint[],
  max = MAX_SURVEY_POINTS,
  keep: ReadonlySet<SurveyPoint> = new Set(),
): SurveyPoint[] | null {
  if (points.length <= max) return [...points];
  // Rezerva na body, které se po kontrole vrátí.
  const goal = Math.floor(max * 0.95);
  let kept = new Set(points);
  for (let round = 0; kept.size > max && round < 8; round++) {
    const list = [...kept];
    const base = list.filter((p, i) => (i + round) % 2 === 0 || !isUsed(p) || p.checked || keep.has(p));
    const mesh = meshOf(base);
    if (!mesh) return null;
    const stay = new Set(base);
    let room = list.length - goal;
    const next = list.filter((p) => stay.has(p) || room <= 0 || off(mesh, p) || room-- <= 0);
    const checked = mended(points, new Set(next));
    if (!checked || (checked.size >= kept.size && round > 1)) return null;
    kept = checked;
  }
  return kept.size > max ? null : points.filter((p) => kept.has(p));
}
