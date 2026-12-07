// Úpravy stopy (navrh-schodiste-2 část 2.3, doplněk E3): délka přímého ramene od pevného konce (pohne se jen
// druhý konec – základ 25), osa stopy pro přesun a úchopy a přenesení špendlíků na novou stopu.
import { add, dist, dot, mid, mul, sub, type Vec2 } from '../geometry/index.ts';
import { convexHull } from '../wall-roof/section.ts';
import { flightDir, isStraightFlight, zoneSide, type StairFlightZone, type StairZone } from './footprint.ts';

/** Přímé rameno dané délky; `keep` = který konec zůstane na místě. */
export function resizeFlight(
  z: StairFlightZone,
  length: number,
  keep: 'start' | 'end',
): StairFlightZone | string {
  if (!isStraightFlight(z)) return 'Délku jde zadat jen přímému rameni';
  if (!(length > 0)) return 'Délka ramene musí být kladná';
  const d = flightDir(z);
  const [l0, r0, l1, r1] = [z.left[0], z.right[0], z.left[1], z.right[1]] as [Vec2, Vec2, Vec2, Vec2];
  const now = dot(sub(mid(l1, r1), mid(l0, r0)), d);
  const by = length - now;
  return keep === 'start'
    ? { ...z, left: [l0, add(l1, mul(d, by))], right: [r0, add(r1, mul(d, by))] }
    : { ...z, left: [add(l0, mul(d, -by)), l1], right: [add(r0, mul(d, -by)), r1] };
}

/** Osa stopy: středy první a poslední hrany ramen (u zabíhavých i středy lomů), bez opakovaných bodů. */
export function zonesAxis(zones: readonly StairZone[]): Vec2[] {
  const out: Vec2[] = [];
  for (const z of zones)
    if (z.kind === 'flight') {
      // Oblouk (K4) po krátkých úsečkách – oba okraje mají stejný počet bodů.
      const [L, R] = [zoneSide(z, 'left'), zoneSide(z, 'right')];
      L.forEach((p, i) => {
        const c = mid(p, R[Math.min(i, R.length - 1)] as Vec2);
        const last = out[out.length - 1];
        if (!last || dist(last, c) > 1) out.push(c);
      });
    }
  const first = out[0] ?? { x: 0, y: 0 };
  return out.length >= 2 ? out : [first, add(first, { x: 1, y: 0 })];
}

/** Šířka prvního ramene stopy (mm). */
export function zonesWidth(zones: readonly StairZone[]): number {
  const f = zones.find((z): z is StairFlightZone => z.kind === 'flight');
  return f ? dist(f.left[0] as Vec2, f.right[0] as Vec2) : 0;
}

/** Špendlíky staré stopy přenesené na novou, když má stejný sled zón. */
export function keepPins(next: readonly StairZone[], old: readonly StairZone[]): StairZone[] {
  const same = next.length === old.length && next.every((z, i) => z.kind === old[i]?.kind);
  if (!same) return [...next];
  return next.map((z, i) => {
    const o = old[i] as StairZone;
    if (z.kind === 'flight' && o.kind === 'flight') return { ...z, risers: z.risers ?? o.risers };
    if (z.kind === 'landing' && o.kind === 'landing') return { ...z, level: z.level ?? o.level };
    return z;
  });
}

/**
 * Sousední podesty z čáry (U = dva rohy a nulový kus mezi nimi) spojené do jedné zóny – obrys je konvexní
 * obal (podesty z čáry jsou obdélníky vedle sebe). Pro uložení stopy po zónách: jedna podesta = jeden obrys
 * s úchopy.
 */
export function mergeLandings(zones: readonly StairZone[]): StairZone[] {
  const out: StairZone[] = [];
  for (const z of zones) {
    const last = out[out.length - 1];
    if (z.kind === 'landing' && last?.kind === 'landing' && z.outline !== 'auto' && last.outline !== 'auto')
      out[out.length - 1] = {
        kind: 'landing',
        outline: convexHull([...last.outline, ...z.outline]),
        level: last.level ?? z.level,
      };
    else out.push(z);
  }
  return out;
}
