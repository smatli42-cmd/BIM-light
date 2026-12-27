// LED pásek v hliníkovém profilu na desce nábytku (menu nábytku E7): police, dno, strop, bok, příčka i záda. Délku má
// podle desky bez odsazení na obou koncích, proto se se šířkou skříně změní sám. Výchozí místo podle praxe: pod policí
// 25 mm od přední hrany – svítí na obsah, ne do očí. Se zadaným bodem jen v jedné přihrádce (led-bay.ts). Je součást nábytku, do legendy elektro se nepočítá.
import type { LocalBox } from './frame.ts';
import { ledHostBox } from './led-bay.ts';
import { fittingSide } from './fitting-side.ts';
import type { CabinetFitting } from './fittings.ts';
import type { Board, Cabinet } from './types.ts';
import { UPHOLSTERY_SIDES, type UpholsterySide } from './upholstery-types.ts';

/** Pole LED pásku v `CabinetFitting`. */
export interface LedFields {
  /** Hrana desky, podél které pásek vede; chybí = přední, u desky po čele horní. */
  readonly edge?: UpholsterySide;
  /** Mezera od hrany k profilu (mm). */
  readonly offset?: number;
  /** Mezera na obou koncích (mm). */
  readonly ends?: number;
  /** Profil zapuštěný do desky; chybí = přisazený. */
  readonly recessed?: boolean;
}

/** Šířka profilu, výška přisazeného a lem zapuštěného nad deskou (mm). */
export const LED = { width: 17, height: 8, rim: 1, offset: 25, ends: 20 } as const;

type Axis = 'x' | 'y' | 'z';
const AXIS: Readonly<Record<UpholsterySide, Axis>> = {
  left: 'x',
  right: 'x',
  front: 'y',
  back: 'y',
  bottom: 'z',
  top: 'z',
};
const SIZE = { x: 'dx', y: 'dy', z: 'dz' } as const;
const NORMAL: Readonly<Record<Board['orientation'], Axis>> = { flat: 'z', front: 'y', side: 'x' };

/** Hrany desky, podél kterých pásek může vést. */
export const ledEdges = (b: Pick<Board, 'orientation'>): readonly UpholsterySide[] =>
  UPHOLSTERY_SIDES.filter((s) => AXIS[s] !== NORMAL[b.orientation]);

/** Hrana pásku: zadaná, jinak přední (u desky po čele horní). */
export const ledEdge = (b: Pick<Board, 'orientation'>, f: Pick<LedFields, 'edge'>): UpholsterySide =>
  f.edge && ledEdges(b).includes(f.edge) ? f.edge : b.orientation === 'front' ? 'top' : 'front';

/** Profil pásku v soustavě skříně. */
export function ledBox(c: Cabinet, b: Board, f: CabinetFitting): LocalBox {
  const k = ledHostBox(c, b, f);
  const side = fittingSide(c, b, f) ?? 'bottom';
  const edge = ledEdge(b, f);
  const [out, across] = [AXIS[side], AXIS[edge]];
  const along = (['x', 'y', 'z'] as const).find((a) => a !== out && a !== across) as Axis;
  const height = f.recessed ? LED.rim : LED.height;
  const wide = Math.min(LED.width, k[SIZE[across]]);
  const off = Math.min(f.offset ?? LED.offset, k[SIZE[across]] - wide);
  const full = k[SIZE[along]];
  const ends = Math.min(f.ends ?? LED.ends, Math.max(0, (full - LED.width) / 2));
  const low = (s: UpholsterySide) => s === 'left' || s === 'front' || s === 'bottom';
  const at: Record<Axis, number> = { x: k.x, y: k.y, z: k.z };
  const size: Record<Axis, number> = { x: 0, y: 0, z: 0 };
  at[out] = low(side) ? k[out] - height : k[out] + k[SIZE[out]];
  size[out] = height;
  at[across] = low(edge) ? k[across] + off : k[across] + k[SIZE[across]] - off - wide;
  size[across] = wide;
  at[along] = k[along] + ends;
  size[along] = full - 2 * ends;
  return { ...at, dx: size.x, dy: size.y, dz: size.z };
}

export const ledRowName = (f: Pick<LedFields, 'recessed'>, length: number): string =>
  `LED pásek v ${f.recessed ? 'zapuštěném' : 'přisazeném'} Al profilu, délka ${length} mm`;
