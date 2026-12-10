// Značka otevírání křídla „jako u oken“ (vzor uživatele 2026-12-10, docs/navrh-nabytek-na-miru.md kap. 5):
// od závěsu k otevřenému volnému rohu křídla (přímka v plné šířce) a obloučkem se středem v závěsu zpět
// k zavřenému volnému rohu. Společná geometrie pro dvířka skříní (a později okna); typ a pero čáry určí
// funkce grafiky volajícího.
import { add, mul, type Vec2 } from './vec.ts';

/** Úhel otevřeného křídla ve značce (vzor ~20°). */
export const SWING_MARK_ANGLE = (20 * Math.PI) / 180;
const STEPS = 8;

/**
 * Lomená čára značky: závěs → otevřený roh → oblouček → zavřený roh.
 * `along` = jednotkový směr od závěsu k volné straně zavřeného křídla, `out` = jednotkový směr otevírání
 * (kolmo k křídlu), `width` = šířka křídla.
 */
export function swingMark(
  hinge: Vec2,
  along: Vec2,
  out: Vec2,
  width: number,
  angle = SWING_MARK_ANGLE,
): Vec2[] {
  const at = (a: number) => add(hinge, add(mul(along, width * Math.cos(a)), mul(out, width * Math.sin(a))));
  const arc = Array.from({ length: STEPS + 1 }, (_, i) => at((angle * (STEPS - i)) / STEPS));
  return [hinge, ...arc];
}
