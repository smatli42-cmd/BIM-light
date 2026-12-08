// Společné pro generátory dílů rovného ramene (K2): průřez v rovině ramene (u po ose od nástupu, z výška)
// protažený mezi bočními polohami (kladně vlevo), ořez průřezu vodorovnou rovinou a souvislosti ramene
// (tloušťky obkladu, boční meze stupnic, zda rameno začíná na podlaze / končí v podlaží nad).
import type { Vec3 } from '../../covering/frame.ts';
import type { StairGeometry } from '../geometry.ts';
import type { StairRun } from '../layout.ts';
import { p3, prism } from '../prism.ts';
import { edgeStation, runPoint, treadTop } from '../run-steps.ts';
import { onFlight, partsOfKind, type StairPart } from './types.ts';

/** Průřez (u, z) – konvexní mnohoúhelník. */
export type Sec = [number, number][];

/** Hranol průřezu protažený mezi bočními polohami l0 a l1 ramene. */
export const extrude = (run: StairRun, sec: Sec, l0: number, l1: number): Vec3[][] =>
  prism(
    sec.map(([u, z]) => p3(runPoint(run, u, l0), z)),
    sec.map(([u, z]) => p3(runPoint(run, u, l1), z)),
  );

/** Ořez konvexního průřezu: ponechá část nad zMin (sign 1) nebo pod zMax (sign −1). */
export function clipZ(sec: Sec, level: number, sign: 1 | -1 = 1): Sec {
  const out: Sec = [];
  const f = (z: number) => sign * (z - level);
  sec.forEach((p, i) => {
    const q = sec[(i + 1) % sec.length] as [number, number];
    const [fp, fq] = [f(p[1]), f(q[1])];
    if (fp >= 0) out.push(p);
    if (fp >= 0 !== fq >= 0) {
      const t = fp / (fp - fq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out.length >= 3 ? out : [];
}

/** Obdélník průřezu (prázdný, když nemá plochu). */
export const box = (u0: number, u1: number, z0: number, z1: number): Sec =>
  u1 - u0 > 0.5 && z1 - z0 > 0.5
    ? [
        [u0, z0],
        [u1, z0],
        [u1, z1],
        [u0, z1],
      ]
    : [];

/** Souvislosti ramene pro díly. */
export interface RunCtx {
  readonly g: StairGeometry;
  readonly run: StairRun;
  /** Tloušťka stupnice a podstupnice na rameni (0 = díl chybí). */
  readonly tread: number;
  readonly riser: number;
  /** Tloušťka pochozí vrstvy na podestách (stupnice s `landings`; 0 = deska podesty je nahoře). */
  readonly landingTread: number;
  /** Rameno začíná na podlaze (zakončení dole) / končí v podlaží nad (zakončení nahoře). */
  readonly foot: boolean;
  readonly head: boolean;
  /** Boční meze stupnic a podstupnic (mezi bočními schodnicemi, odsazení stupnice). */
  readonly lat: readonly [number, number];
  /** Přední hrana j (0…treads) a horní líc stupně k (0 = nástup ramene). */
  readonly edge: (j: number) => number;
  readonly top: (k: number) => number;
}

/** Boční poloha osy pásů schodnice (kladně vlevo). */
export function stringerLats(p: Extract<StairPart, { kind: 'stringer' }>, width: number): number[] {
  const half = width / 2;
  const outer = half - p.offset - p.width / 2;
  if (p.position === 'side') {
    const both = p.sides === 'both';
    return [...(both || p.sides === 'left' ? [outer] : []), ...(both || p.sides === 'right' ? [-outer] : [])];
  }
  const n = Math.max(1, Math.round(p.count));
  if (n === 1) return [0];
  return Array.from({ length: n }, (_, i) => -outer + (2 * outer * i) / (n - 1));
}

/** Souvislosti ramene ze skladby. */
export function runCtx(g: StairGeometry, run: StairRun, parts: readonly StairPart[]): RunCtx {
  const on = parts.filter((p) => onFlight(p, run.index));
  const tread = partsOfKind(on, 'tread')[0];
  const riser = partsOfKind(on, 'riser')[0];
  const half = run.width / 2;
  let left = half - (tread?.sideOffset ?? 0);
  let right = -left;
  for (const s of partsOfKind(on, 'stringer').filter((x) => x.position === 'side')) {
    const inner = half - s.offset - s.width;
    if (s.sides !== 'right') left = Math.min(left, inner);
    if (s.sides !== 'left') right = Math.max(right, -inner);
  }
  const last = g.layout.runs.length - 1;
  return {
    g,
    run,
    tread: tread?.thickness ?? 0,
    riser: riser?.thickness ?? 0,
    landingTread: partsOfKind(parts, 'tread').find((t) => t.landings)?.thickness ?? 0,
    foot: run.index === 0,
    head: run.index === last && Math.abs(run.zEnd - g.top) < 1,
    lat: [right, left],
    edge: (j) => edgeStation(run, j),
    top: (k) => treadTop(g, run, k),
  };
}
