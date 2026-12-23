// Konzolové schodiště a stěna (připomínka uživatele 2026-12-02: „stupně kotvené do stěny“; základ 24 – vazba
// je uložená, ne shoda souřadnic): stupně jsou vetknuté do stěny `wallId` podél jedné strany ramen. Stěna se
// nabídne sama (nejbližší stěna podlaží, jejíž osa je do poloviny tloušťky + 300 mm od okraje prvního ramene),
// kontrola hlásí chybějící nebo vzdálenou stěnu.
import { add, leftNormal, mul, nearestOnPath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { wallLine, wallThicknesses } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import type { StairGeometry } from './geometry.ts';
import type { Stair } from './types.ts';

/** Nejvyšší vzdálenost okraje ramene od líce stěny, kdy jsou stupně ještě vetknuté (mm). */
export const CANTILEVER_REACH = 300;

/** Body podél levého a pravého okraje prvního ramene (třetiny délky). */
function sidePoints(g: StairGeometry, width: number): Record<'left' | 'right', Vec2[]> {
  const run = g.layout.runs[0];
  if (!run) return { left: [], right: [] };
  const L = Math.max(1, run.treads) * (run.going || g.steps.tread);
  const n = leftNormal(run.dir);
  const pts = (k: number) =>
    [0.25, 0.5, 0.75].map((f) => add(add(run.start, mul(run.dir, f * L)), mul(n, (k * width) / 2)));
  return { left: pts(1), right: pts(-1) };
}

/** Vzdálenost okraje ramene od líce stěny (mm); Infinity = stěna jinde. */
function gapTo(model: Model, w: Wall, pts: readonly Vec2[]): number {
  const faces = (['ref', 'opp'] as const).map((k) => wallLine(model, w, (s) => s.faces[k]));
  const t = Math.max(...Object.values(wallThicknesses(model, w)));
  return Math.max(
    ...pts.map((p) => {
      const [a, b] = faces.map((f) => nearestOnPath(f, p).distance) as [number, number];
      // Bod mezi líci (okraj ramene zapuštěný do stěny) má mezeru zápornou.
      return Math.max(a, b) <= t + 0.5 ? -Math.min(a, b) : Math.min(a, b);
    }),
  );
}

/** Stěna u strany schodiště a strana (vetknutí); null = žádná v dosahu. */
export function cantileverWall(
  model: Model,
  s: Stair,
  g: StairGeometry,
  only?: Id,
): { wallId: Id; side: 'left' | 'right'; gap: number } | null {
  const sides = sidePoints(g, s.width);
  let best: { wallId: Id; side: 'left' | 'right'; gap: number } | null = null;
  for (const e of Object.values(model.elements)) {
    if (e.category !== 'wall' || e.storeyId !== s.storeyId || (only && e.id !== only)) continue;
    for (const side of ['left', 'right'] as const) {
      const gap = gapTo(model, e as Wall, sides[side]);
      if (Math.abs(gap) <= CANTILEVER_REACH && (!best || Math.abs(gap) < Math.abs(best.gap)))
        best = { wallId: e.id, side, gap };
    }
  }
  return best;
}
