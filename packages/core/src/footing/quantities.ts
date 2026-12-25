// Objem betonu a plocha bednění základů ze sloučeného obrysu: průnik v rohu a v T se počítá jednou.
import { polygonsArea } from '../covering/polygon.ts';
import { loftVolume } from './loft.ts';
import { mergedOutline } from './outline.ts';
import { pathLength } from '../geometry/index.ts';
import type { FootingBody, FootingSolved } from './foundation.ts';
import type { FootingPart } from './types.ts';

export interface FootingQuantities {
  /** Objem betonových částí (m³). */
  readonly concrete: number;
  /** Plocha ztraceného bednění ve směru stěny (m²) = objem / tloušťka tvárnice. */
  readonly formwork: number;
  /** Objem ztraceného bednění (m³). */
  readonly formworkVolume: number;
}

/** Část základu ve výkazu a v IFC: čistá délka (m) je bez průniku v rohu a v T, tedy objem / průřez. */
export interface FootingPartQuantities {
  readonly part: FootingPart;
  /** Tělesa části bez odečtu prostupů. */
  readonly bodies: readonly FootingBody[];
  /** m³ po odečtu prostupů. */
  readonly volume: number;
  /** mm; pas s odskoky má průměrnou výšku a `heights` = nejnižší a nejvyšší úsek. */
  readonly width: number;
  readonly height: number;
  readonly heights: readonly [number, number];
  /** m; patka délku nemá (počítá se na kusy). */
  readonly length: number;
}

/** Hlavní betonová část pasu (nejširší); v odskoku se překrývá ona. */
export function mainConcrete(s: FootingSolved): FootingPart | undefined {
  const own = s.type.parts.filter((p) => s.concreteParts.has(p.id));
  return own.sort((a, b) => (s.widths[b.id] ?? 0) - (s.widths[a.id] ?? 0))[0];
}

/** Průřez části (mm²): u stupňovité části průměr obou stupňů, u zkosené svislá část a lichoběžník. */
function crossSection(s: FootingSolved, bodies: readonly FootingBody[], width: number): number {
  const top = bodies[0]?.part.topWidth;
  const h = bodies.reduce((t, b) => t + b.z1 - b.z0, 0);
  if (bodies[0]?.part.profile === 'rect' || !top) return width * h;
  const upper = 'fixed' in top ? top.fixed : Math.max(top.min, s.hostWidth + top.left + top.right);
  if (bodies[0]?.part.profile === 'step') return ((width + upper) / 2) * h;
  const slope = Math.min(h, bodies[0]?.part.taperHeight ?? 0);
  return width * h - ((width - Math.min(width, upper)) / 2) * slope;
}

const volumeOf = (bodies: readonly FootingBody[]) => bodies.reduce((t, b) => t + bodyVolume(b), 0);

/** Pas s odskoky: délka = půdorys části / šířka, výška = objem / půdorys (překrytí betonu je v ní). */
function stepped(
  s: FootingSolved,
  part: FootingPart,
  bodies: readonly FootingBody[],
  volume: number,
  width: number,
) {
  const plan = polygonsArea(mergedOutline(bodies)) || 1;
  const all = s.segments.flatMap((x) => x.parts.filter((p) => p.part === part).map((p) => p.z1 - p.z0));
  const heights: [number, number] = [Math.min(...all), Math.max(...all)];
  return { height: (volume * 1e9) / plan, heights, length: plan / (width || 1) / 1000 };
}

/** Míry základu po částech; část bez tělesa se vynechá. */
export const footingPartQuantities = (s: FootingSolved): FootingPartQuantities[] =>
  s.type.parts.flatMap((part): FootingPartQuantities[] => {
    const bodies = s.bodies.filter((b) => b.part.id === part.id);
    if (!bodies.length) return [];
    const gross = volumeOf(bodies);
    const width = s.widths[part.id] ?? 0;
    const own = s.net.filter((b) => b.part.id === part.id);
    const base = { part, bodies, volume: s.openings.length ? volumeOf(own) : gross, width };
    if (s.segments.length > 1) return [{ ...base, ...stepped(s, part, bodies, gross, width) }];
    const height = bodies.reduce((t, b) => t + b.z1 - b.z0, 0);
    const length = s.pad ? 0 : (gross * 1e9) / (crossSection(s, bodies, width) || 1) / 1000;
    return [{ ...base, height, heights: [height, height], length }];
  });

/** Objem a plocha na dvě místa; polovina vždy nahoru (14,775 → 14,78), ať okno, seznam i výkaz ukážou totéž. */
export const round2 = (v: number): number => Math.round(v * 100 + 1e-6) / 100;

export const bodyVolume = (b: FootingBody): number => loftVolume(b) / 1e9;

const NONE: FootingQuantities = { concrete: 0, formwork: 0, formworkVolume: 0 };

export function footingQuantities(s: FootingSolved): FootingQuantities {
  return s.net.reduce((q, b) => {
    const v = bodyVolume(b);
    if (!b.part.formwork) return s.concreteParts.has(b.part.id) ? { ...q, concrete: q.concrete + v } : q;
    const t = s.widths[b.part.id] ?? 0;
    return {
      ...q,
      formwork: q.formwork + (t ? (v * 1000) / t : 0),
      formworkVolume: q.formworkVolume + v,
    };
  }, NONE);
}

export const totalQuantities = (list: readonly FootingSolved[]): FootingQuantities =>
  list.map(footingQuantities).reduce(
    (a, b) => ({
      concrete: a.concrete + b.concrete,
      formwork: a.formwork + b.formwork,
      formworkVolume: a.formworkVolume + b.formworkVolume,
    }),
    NONE,
  );

/** Délka pasu po ose mezi konci (mm). */
export const footingLength = (s: FootingSolved): number => pathLength(s.axis);
