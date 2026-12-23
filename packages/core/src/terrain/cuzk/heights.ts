// Výšky DMR 5G do sítě terénu (navrh-teren 3.1, příklad 2 a 5). Body sítě leží přesně na bodech služby, takže se
// výšky nepřepočítávají a v bodě sítě se liší jen zaokrouhlením na centimetry.
import { encodeHeights, round2, type GridHeights } from '../grid.ts';
import type { JtskBox } from '../types.ts';
import { CuzkError } from './error.ts';
import { readHeightTiff } from './tiff.ts';

/** Rozteč bodů služby (m) a poloha její sítě (rozsah služby, střed prvního obrazového bodu). */
export const DMR_STEP = 2;
const LATTICE = { x: -904_702.6, y: -935_119.12 } as const;
/** Výšky v ČR jsou 115–1603 m; mimo tyto meze jde o prázdný bod (na hranici služba vrací 0). */
const VALID = { min: 50, max: 1700 } as const;

/** Území republiky v S-JTSK (m): hrubý obdélník, přesně rozhodnou chybějící výšky. */
export const CZ_BOX: JtskBox = { x0: -905_000, y0: -1_228_000, x1: -431_000, y1: -935_000 };

export const OUTSIDE = 'Tohle místo je mimo Českou republiku. ČÚZK pro něj výšky nemá.';

export const insideCz = (e: number, n: number) =>
  e >= CZ_BOX.x0 && e <= CZ_BOX.x1 && n >= CZ_BOX.y0 && n <= CZ_BOX.y1;

export interface DmrGrid {
  readonly x0: number;
  readonly y0: number;
  readonly cols: number;
  readonly rows: number;
  readonly step: number;
}

/** Body služby kolem středu: čtverec o straně `size` metrů, zarovnaný na síť služby. */
export function dmrGrid([e, n]: readonly [number, number], size: number): DmrGrid {
  const snap = (v: number, o: number) => round2(o + Math.round((v - o) / DMR_STEP) * DMR_STEP);
  const count = Math.round(size / DMR_STEP) + 1;
  return {
    x0: snap(e - size / 2, LATTICE.x),
    y0: snap(n - size / 2, LATTICE.y),
    cols: count,
    rows: count,
    step: DMR_STEP,
  };
}

/** Okraje obrazových bodů pro dotaz (body sítě jsou jejich středy). */
export const dmrBox = (g: DmrGrid): JtskBox => ({
  x0: g.x0 - g.step / 2,
  y0: g.y0 - g.step / 2,
  x1: g.x0 + (g.cols - 0.5) * g.step,
  y1: g.y0 + (g.rows - 0.5) * g.step,
});

/** Odpověď služby jako výšky sítě. Bez jediné platné výšky = mimo republiku. */
export function readHeights(bytes: Uint8Array, g: DmrGrid): GridHeights {
  const t = readHeightTiff(bytes, g.cols, g.rows);
  const z: (number | null)[] = [];
  for (let r = g.rows - 1; r >= 0; r--)
    for (let c = 0; c < g.cols; c++) {
      const v = t.at(c, r);
      z.push(v !== null && v >= VALID.min && v <= VALID.max ? v : null);
    }
  const coded = encodeHeights(z);
  if (!coded) throw new CuzkError(OUTSIDE);
  return coded;
}
