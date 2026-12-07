// Předvolby po oblouku (etapa K4a): točité schodiště (rameno po oblouku kolem volného zrcadla) a vřetenové
// (vnitřní poloměr = poloměr vřetena). Výsledkem je stopa po zónách – jedna zóna po oblouku, nic jiného se
// neukládá. Nástup: `origin` = střed první podstupnice, `direction` = směr výstupu, `turn` = kam se schodiště
// točí (střed oblouku je na té straně). Středový úhel se buď zadá, nebo vyjde z počtu stupnic a b typu
// (b po tětivě na výstupní čáře, E8); víc než dvě otáčky se odmítnou (zvětšit poloměr / pevný úhel).
import { add, leftNormal, mul, vec, type Vec2 } from '../geometry/index.ts';
import { ARC_MAX_SWEEP, ARC_MIN_INNER } from './arc-zone.ts';
import type { StairSteps } from './calc.ts';
import { arcZone, type StairFlightZone } from './footprint.ts';
import { walklineCurved } from './skeleton-arc.ts';

export interface ArcPresetInput {
  readonly origin: Vec2;
  /** Směr výstupu na nástupu (° od osy x, proti směru hodin). */
  readonly direction: number;
  readonly turn: 'left' | 'right';
  readonly width: number;
  /** Vnitřní poloměr (zrcadlo / vřeteno, mm). */
  readonly radius: number;
  /** Středový úhel (°, bez znaménka); null = z počtu stupnic a b. */
  readonly sweep: number | null;
}

const round = (p: Vec2): Vec2 => vec(Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10);

/** Středový úhel, aby n − 1 stupnic s b po tětivě na výstupní čáře vyplnilo rameno (°). */
export function arcSweepFor(steps: StairSteps, radius: number, width: number): number {
  const rw = radius + width - walklineCurved(width);
  const step = 2 * Math.asin(Math.min(1, steps.tread / (2 * rw)));
  return (Math.max(1, steps.risers - 1) * step * 180) / Math.PI;
}

/**
 * Středový úhel vřetenového schodiště (K4b): z počtu stupnic a b typu, ale nejvýš tolik, aby nad každým stupněm
 * zbyla podchodná výška k vyššímu stupni o otáčku dál (`need(sklon)` + hloubka konstrukce `depth`). Sklon
 * závisí na b, které závisí na úhlu – tři kroky stačí (mění se o jednotky mm).
 */
export function spiralSweepFor(
  steps: StairSteps,
  radius: number,
  width: number,
  need: (slopeDeg: number) => number,
  depth: number,
): number {
  const free = arcSweepFor(steps, radius, width);
  const rw = radius + width - walklineCurved(width);
  const n = Math.max(1, steps.risers - 1);
  let sweep = free;
  for (let i = 0; i < 3; i++) {
    const b = 2 * rw * Math.sin(((sweep / n) * Math.PI) / 360);
    const slope = (Math.atan2(steps.riser, b) * 180) / Math.PI;
    // O otáčku výš leží nejméně ⌊360 / Δθ⌋ stupňů: (360 / Δθ − 1) · h ≥ need + depth.
    const cap = (n * 360) / ((need(slope) + depth) / steps.riser + 1);
    sweep = Math.min(free, cap);
  }
  return Math.floor(sweep);
}

/** Zóna po oblouku pro předvolbu, nebo text chyby. */
export function arcPresetZone(p: ArcPresetInput, steps: StairSteps): StairFlightZone | string {
  if (p.radius < ARC_MIN_INNER) return `Vnitřní poloměr musí být aspoň ${ARC_MIN_INNER} mm`;
  if (p.width <= 0) return 'Šířka ramene musí být kladná';
  const sweep = p.sweep ?? arcSweepFor(steps, p.radius, p.width);
  if (sweep > ARC_MAX_SWEEP + 1e-6)
    return (
      `Stupně se do dvou otáček nevejdou (${Math.round(sweep)}°) – zvětšete vnitřní poloměr nebo šířku, ` +
      'nebo zadejte středový úhel (stupně budou užší)'
    );
  const a = (p.direction * Math.PI) / 180;
  const d = vec(Math.cos(a), Math.sin(a));
  const toCenter = p.turn === 'left' ? leftNormal(d) : mul(leftNormal(d), -1);
  const mid = p.radius + p.width / 2;
  const center = round(add(p.origin, mul(toCenter, mid)));
  const inner = round(add(p.origin, mul(toCenter, p.width / 2)));
  const outer = round(add(p.origin, mul(toCenter, -p.width / 2)));
  const signed = ((p.turn === 'left' ? 1 : -1) * Math.round(sweep * 100)) / 100;
  return p.turn === 'left'
    ? arcZone({ center, sweep: signed }, inner, outer, null)
    : arcZone({ center, sweep: signed }, outer, inner, null);
}
