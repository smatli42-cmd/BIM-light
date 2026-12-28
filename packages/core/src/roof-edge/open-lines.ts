// Hrany střechy bez částí uvnitř svislých otvorů (nález z praxe 2026-12-28): okap přerušený vikýřem v líci
// fasády tam není, takže nemá okapnici, žlab ani čelní prkno. Hrana na okraji otvoru zůstává. Jen výpočet.
import { cross, dist, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { outsideHole } from '../roof/hole-rims.ts';
import { roofHoles } from '../roof/holes.ts';
import type { RoofLine } from '../roof/lines.ts';
import type { Roof } from '../roof/types.ts';

/** Kratší zbytek hrany je jen zaokrouhlení (mm). */
const MIN = 1;

/** Leží hrana na okraji otvoru? (vikýř až na hřeben: hřeben tam je, jen se v něm potkají jiné roviny) */
const alongRim = (a: Vec2, b: Vec2, hole: readonly Vec2[]) =>
  hole.some((p, i) => {
    const q = hole[(i + 1) % hole.length] as Vec2;
    const len = dist(p, q) || 1;
    return [a, b].every((x) => Math.abs(cross(sub(q, p), sub(x, p))) / len < MIN);
  });

/** Hrana rozdělená na kusy mimo otvory; bez dotčení otvorem zůstane tatáž. */
function openParts(line: RoofLine, holes: ReturnType<typeof roofHoles>): RoofLine[] {
  const { a, b } = line;
  const whole = dist(a, b);
  if (whole < MIN) return [line];
  let parts: [Vec2, Vec2][] = [[a, b]];
  for (const h of holes.filter((x) => !alongRim(a, b, x)))
    parts = parts.flatMap(([p, q]) => outsideHole(p, q, h));
  const left = parts.reduce((s, [p, q]) => s + dist(p, q), 0);
  if (whole - left < MIN) return [line];
  const at = (p: Vec2) => ({ x: p.x, y: p.y, z: a.z + ((b.z - a.z) * dist(a, p)) / whole });
  return parts.filter(([p, q]) => dist(p, q) >= MIN).map(([p, q]) => ({ ...line, a: at(p), b: at(q) }));
}

/** Hrany střechy, které na ní opravdu jsou (bez úseků v otvorech). */
export function openRoofLines(model: Model, roof: Roof, lines: readonly RoofLine[]): readonly RoofLine[] {
  const holes = roofHoles(model, roof.id);
  return holes.length ? lines.flatMap((l) => openParts(l, holes)) : lines;
}
