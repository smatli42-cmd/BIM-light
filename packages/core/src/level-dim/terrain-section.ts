// Výškové kóty terénu v řezu a pohledu (ČSN 01 3420; Revit Spot Elevation na terénu, Archicad Level
// Dimension na terénu): praporek navázaný na kótu terénu u nároží z půdorysu (kroužek RT / UT, terrain.ts).
// Hodnota i text („UT=-0,150“) se berou z ní – změna RT / UT v půdorysu změní i řez. Poloha praporku je
// posun od rohu stěny na výkrese, takže jde s rohem. Roh je v řezu vidět, když leží v šířce výkresu
// a v pásmu pohledu (na rovině řezu nebo za ní do hloubky). Plný trojúhelník (terén, ČSN 01 3420).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import type { LevelLook } from './look.ts';
import { planLevelPoint, type PlanLevelDimension } from './plan.ts';
import { DEFAULT_TERRAIN_LABELS } from './terrain.ts';
import { absoluteText, elevationText } from './value.ts';

export type TerrainWhich = 'rt' | 'ut';

/** Roh je na rovině řezu, když je do této vzdálenosti před ní (mm) – líc stěny v rovině řezu. */
const PLANE_TOL = 1;

/** Kóta terénu v půdorysu (kroužek), nebo null. */
export function terrainMarkOf(model: Model, id: Id): PlanLevelDimension | null {
  const d = model.planLevelDims[id];
  return d && d.marker === 'circle' ? d : null;
}

/** Poloha rohu kóty terénu na výkrese řezu (u) a hloubka za rovinou (d); null = v řezu není vidět. */
export function terrainMarkInSection(model: Model, s: Section, id: Id): { u: number; d: number } | null {
  const mark = terrainMarkOf(model, id);
  if (!mark) return null;
  const f = effectiveFrame(model.sectionPresets, s);
  const p = toFrame(f, planLevelPoint(model, mark));
  // Na zalomení čáry patří roh oběma úsekům: rozhodne ten, který ho vidí.
  const d = f.parts
    .filter((x) => p.u >= x.u0 - PLANE_TOL && p.u <= x.u1 + PLANE_TOL)
    .map((x) => p.d - x.d0)
    .find((x) => x >= -PLANE_TOL && x <= f.depth);
  return d === undefined ? null : { u: p.u, d };
}

/**
 * Kóty terénu viditelné v řezu, jedna na místo výkresu: rohy, které se promítnou na stejné místo (přední
 * a zadní nároží v pohledu), zastoupí ten bližší rovině řezu.
 */
export function sectionTerrainMarks(model: Model, s: Section): { id: Id; u: number }[] {
  const seen = Object.keys(model.planLevelDims)
    .map((id) => ({ id, at: terrainMarkInSection(model, s, id) }))
    .filter((x): x is { id: Id; at: { u: number; d: number } } => x.at !== null)
    .sort((a, b) => a.at.d - b.at.d);
  const out: { id: Id; u: number }[] = [];
  for (const x of seen) if (!out.some((o) => Math.abs(o.u - x.at.u) < 50)) out.push({ id: x.id, u: x.at.u });
  return out.sort((a, b) => a.u - b.u);
}

/** Text praporku kóty terénu podle popisků stylu: „UT=-0,150“ (absolutně „UT=250,850 m n. m.“). */
export function terrainMarkText(
  model: Model,
  look: Pick<LevelLook, 'terrain' | 'format'>,
  which: TerrainWhich,
  z: number,
  abs: boolean,
) {
  const word = (look.terrain ?? DEFAULT_TERRAIN_LABELS)[which];
  return `${word}=${abs ? absoluteText(model, z, look.format) : elevationText(z, look.format)}`;
}

/**
 * Po příkazu (commands/follow.ts): výškové kóty v řezech navázané na smazanou kótu terénu zaniknou s ní
 * (všechny cesty mazání – výběr, skupina, podlaží – jedním místem).
 */
export function followTerrainLevels(before: Model, after: Model): Model {
  if (before.planLevelDims === after.planLevelDims) return after;
  const lost = Object.values(after.levelDims).filter(
    (d) => d.ref.kind === 'terrainMark' && !terrainMarkOf(after, d.ref.planLevelDimId),
  );
  if (!lost.length) return after;
  const gone = new Set(lost.map((d) => d.id));
  const levelDims = Object.fromEntries(Object.entries(after.levelDims).filter(([id]) => !gone.has(id)));
  return { ...after, levelDims };
}
