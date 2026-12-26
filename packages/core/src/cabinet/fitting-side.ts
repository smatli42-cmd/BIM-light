// Strana desky u kování (menu nábytku E3, STAV-nabytek-atyp „Lavice, pult a doplňky na bok“): háčky, lišta a úchyty
// zrcadla na kterékoli svislé ploše z obou stran, konzole a trny u kterékoli hrany police. Tvar kování se počítá
// vždy jako na přední ploše: deska se otočí do soustavy, kde plocha míří dopředu, a hotové kvádry se otočí zpět.
import type { CabinetFitting, FittingKind } from './fittings.ts';
import { boardBox, type CabinetFrame, type LocalBox } from './frame.ts';
import { add, mul } from '../geometry/index.ts';
import type { Board, Cabinet } from './types.ts';
import { sidesOf, upholsterySide } from './upholstery-side.ts';
import type { UpholsterySide } from './upholstery-types.ts';

type FlatSide = Exclude<UpholsterySide, 'top' | 'bottom'>;
const EDGES: readonly UpholsterySide[] = ['back', 'front', 'left', 'right'];

const isSupport = (kind: FittingKind) => kind === 'bracket' || kind === 'pin';
const onFace = (kind: FittingKind) => kind === 'hook' || kind === 'hangerRail' || kind === 'mirrorClip';

/** Kování, u kterého jde zvolit strana desky (čalounění má vlastní výpočet v upholstery-side.ts). */
export const hasSide = (kind: FittingKind): boolean =>
  isSupport(kind) || onFace(kind) || kind === 'upholstery' || kind === 'led';

/** Strany, které kování na dílci má: široké plochy desky, u konzole a trnů hrany police. */
export const fittingSides = (kind: FittingKind, b: Pick<Board, 'orientation'>): readonly UpholsterySide[] =>
  isSupport(kind) ? EDGES : hasSide(kind) ? sidesOf(b) : [];

/**
 * Strana kování: zadaná, jinak police vzadu, deska po čele vpředu a bok dovnitř kusu. undefined = kování stranu nemá
 * (kolečka, nožky).
 */
export function fittingSide(
  c: Cabinet,
  b: Board,
  f: Pick<CabinetFitting, 'kind' | 'side'>,
): UpholsterySide | undefined {
  const sides = fittingSides(f.kind, b);
  if (f.side && sides.includes(f.side)) return f.side;
  // Svítí se pod polici, z boku a příčky dovnitř kusu.
  if (f.kind === 'led') return b.orientation === 'flat' ? 'bottom' : upholsterySide(c, b, undefined);
  return isSupport(f.kind)
    ? 'back'
    : onFace(f.kind) || f.kind === 'upholstery'
      ? upholsterySide(c, b, undefined)
      : undefined;
}

/** Leží kování jinde než dřív (bez strany na desce po čele nebo u zadní hrany police)? */
export function isTurned(c: Cabinet, f: CabinetFitting): boolean {
  const b = c.boards.find((x) => x.id === f.host);
  return (
    !!b &&
    f.kind !== 'upholstery' &&
    f.kind !== 'led' &&
    hasSide(f.kind) &&
    (!!f.side || (onFace(f.kind) && b.orientation === 'side'))
  );
}

/** Osa, podél které se kování řadí a ve které platí jeho `x`: u boku hloubka y, jinak šířka x. */
export const alongAxis = (b: Pick<Board, 'orientation'> | undefined): 'x' | 'y' =>
  b?.orientation === 'side' ? 'y' : 'x';

const OPPOSITE: Readonly<Record<FlatSide, FlatSide>> = {
  front: 'back',
  back: 'front',
  left: 'right',
  right: 'left',
};

/** Otočení bodu (x, y) o násobek 90°, po kterém plocha strany míří dopředu (k menšímu y). */
const TURN: Readonly<Record<FlatSide, (x: number, y: number) => readonly [number, number]>> = {
  front: (x, y) => [x, y],
  back: (x, y) => [-x, -y],
  right: (x, y) => [y, -x],
  left: (x, y) => [-y, x],
};
const BACK: Readonly<Record<FlatSide, FlatSide>> = {
  front: 'front',
  back: 'back',
  right: 'left',
  left: 'right',
};

function turned(k: LocalBox, to: FlatSide): LocalBox {
  if (to === 'front') return k;
  const [a, b] = [TURN[to](k.x, k.y), TURN[to](k.x + k.dx, k.y + k.dy)];
  const [x, y] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
  return { ...k, x, y, dx: Math.abs(a[0] - b[0]), dy: Math.abs(a[1] - b[1]) };
}

export interface FittingPlace {
  /** Kvádr dílce v soustavě, kde kování leží na přední ploše (konzole u zadní hrany). */
  readonly box: LocalBox;
  /** Kvádr kování zpět do soustavy skříně. */
  readonly back: (k: LocalBox) => LocalBox;
  /** Libovolný kvádr skříně do téže soustavy. */
  readonly to: (k: LocalBox) => LocalBox;
  /** Půdorysná soustava skříně otočená stejně (vlastní podpěra má tvar, ne kvádr). */
  readonly frame: (f: CabinetFrame) => CabinetFrame;
  /** Natočení dílců rovnoběžných s plochou (opora za policí). */
  readonly parallel: 'front' | 'side';
  /** Otočená soustava má podél plochy opačný směr než skříň – pořadí položek se obrátí. */
  readonly reversed: boolean;
}

/** Kam kování dílce `b` patří: plocha otočená dopředu a cesta zpět. */
export function fittingPlace(c: Cabinet, b: Board, f: Pick<CabinetFitting, 'kind' | 'side'>): FittingPlace {
  const side = (fittingSide(c, b, f) ?? 'front') as FlatSide;
  // Police drží na zadní hraně, háček na líci: dopředu míří strana protější k držené hraně.
  const face = isSupport(f.kind) ? OPPOSITE[side] : fittingSide(c, b, f) ? side : 'front';
  return {
    box: turned(boardBox(b), face),
    back: (k) => turned(k, BACK[face]),
    to: (k) => turned(k, face),
    frame: (f) => {
      const dir = ([x, y]: readonly [number, number]) => add(mul(f.ex, x), mul(f.ey, y));
      const inverse = TURN[BACK[face]];
      return { ...f, ex: dir(inverse(1, 0)), ey: dir(inverse(0, 1)) };
    },
    parallel: face === 'left' || face === 'right' ? 'side' : 'front',
    reversed: face === 'back' || face === 'left',
  };
}
