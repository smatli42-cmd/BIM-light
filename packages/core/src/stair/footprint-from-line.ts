// Stopa z čáry se šířkou (rozhodnutí C1, navrh-schodiste-2 část 2.9): rychlé vytvoření stopy dnešním
// výpočtem – ramena a podesty z osy (layout.ts), zabíhavé stupně v lomech (winders.ts). Výsledkem jsou zóny:
// rameno = okraje od první k poslední podstupnici, podesta = obrys. Slouží příkazům `stair.create`,
// `stair.createPreset`, `stair.update` (čára, šířka, lomy) a migraci 74 → 75; kresba dosavadních schodišť
// se nemění. Stopa se potom ukládá a sama se už nepřepočítá (zásada „stopa je pevná“).
import { add, dist, mid, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { offsetPolyline } from '../railing/offset.ts';
import { stairSteps, type StairSteps } from './calc.ts';
import type { StairZone } from './footprint.ts';
import { stairLayoutOrError, type StairRun } from './layout.ts';
import { centerPath, pathError } from './path.ts';
import type { Stair } from './types.ts';
import { buildWalk } from './walk.ts';

export type StairLine = Pick<
  Stair,
  'points' | 'lineAt' | 'width' | 'corners' | 'landingDepth' | 'winderMethod' | 'typeId' | 'height'
>;

/** Okraje zabíhavého ramene s koncem tam, kde výstupní čára má přesně stupnic × b (čára bývá delší i o zlomek kratší). */
function winderEdges(
  run: StairRun,
  b: number,
  width: number,
): Pick<StairZone & { kind: 'flight' }, 'left' | 'right'> {
  const center = run.left.map((p, i) => mid(p, run.right[i] as Vec2));
  const walk = buildWalk(center, width);
  // Konec zóny jako dosud v délce stupnic × b po čáře; b po tětivě (E8) pak vyjde o zlomek mm menší.
  const spare = typeof walk === 'string' ? 0 : walk.length - run.treads * b;
  const n = center.length;
  const lastLen = dist(center[n - 1] as Vec2, center[n - 2] as Vec2);
  if (Math.abs(spare) < 1e-9 || spare > lastLen - 1) return { left: run.left, right: run.right };
  const d = norm(sub(center[n - 1] as Vec2, center[n - 2] as Vec2));
  const cut = [...center.slice(0, -1), add(center[n - 1] as Vec2, mul(d, -spare))];
  return { left: offsetPolyline(cut, width / 2), right: offsetPolyline(cut, -width / 2) };
}

/** Zóny z čáry pro dané stupně (n, h, b z typu); text = čára nejde postavit. */
export function footprintFromLine(
  line: StairLine,
  steps: StairSteps,
  winderMin: number,
): StairZone[] | string {
  const bad = pathError(line.points, line.corners);
  if (bad) return bad;
  const center = centerPath(line.points, line.lineAt, line.width);
  const layout = stairLayoutOrError(center, steps, line.width, line.landingDepth, 0, {
    corners: line.corners,
    method: line.winderMethod ?? 'proportional',
    winderMin,
  });
  if (typeof layout === 'string') return layout;
  const zones: StairZone[] = [];
  for (const run of layout.runs) {
    for (const l of layout.landings)
      if (Math.abs(l.z - run.zStart) < 1e-6 && run.index > 0)
        zones.push({ kind: 'landing', outline: l.outline.map((p) => ({ ...p })), level: null });
    const e = run.winders ? winderEdges(run, steps.tread, line.width) : run;
    zones.push({
      kind: 'flight',
      left: e.left.map((p) => ({ ...p })),
      right: e.right.map((p) => ({ ...p })),
      risers: null,
    });
  }
  return zones;
}

/** Stopa z čáry schodiště v projektu (výška z vazby na podlaží, stupně z typu). */
export function lineFootprint(model: Model, s: StairLine): StairZone[] | string {
  const type = model.stairTypes?.[s.typeId];
  if (!type) return `Typ schodiště ${s.typeId} neexistuje`;
  let h;
  try {
    h = resolveHeight(model, s.height);
  } catch (e) {
    return (e as Error).message;
  }
  if (!(h.top - h.bottom > 0)) return 'Vršek schodiště musí být nad nástupem';
  const rules = model.stairRules?.[type.rulesId] ?? null;
  const steps = stairSteps(h.top - h.bottom, type.riserMax, type.treadMin, rules?.stepTarget ?? 630);
  return footprintFromLine(s, steps, rules?.winderMin ?? 130);
}
