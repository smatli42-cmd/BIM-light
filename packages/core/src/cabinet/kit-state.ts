// Míry sestaveného kusu, jak je zná uživatel (menu nábytku E4): výška sedu i s pěnou, celková výška, pracovní
// a návštěvnická výška pultu. Čte je příkaz cabinet.setKit i dotaz cabinet.kit.
import type { Model } from '../model/types.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { cabinetBox } from './frame.ts';
import { KIT_BACK, KIT_LEDGE, KIT_SEAT, KIT_WORKTOP, kitBoard, kitOf } from './kit.ts';
import { spacesOf } from './spaces.ts';
import { benchStorageOf, type BenchStorage } from './templates-kits.ts';
import type { Cabinet } from './types.ts';

export interface BenchState {
  readonly kind: 'bench';
  readonly width: number;
  readonly depth: number;
  /** Horní líc pěny sedáku nad spodkem kusu. */
  readonly seatHeight: number;
  /** Horní hrana opěráku; null = bez opěráku. */
  readonly backHeight: number | null;
  readonly backrest: boolean;
  /** Skříňka: open / drawers / doors; null = přihrádky upravené ručně. */
  readonly storage: BenchStorage | null;
}
export interface CounterState {
  readonly kind: 'counter';
  readonly width: number;
  readonly depth: number;
  readonly workHeight: number;
  readonly ledgeHeight: number;
  readonly ledgeDepth: number;
}
export interface PieceState {
  readonly kind: 'parts';
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}
export type KitState = BenchState | CounterState | PieceState;

const topOf = (z: number, t: number) => Math.round(z + t);

/** Tloušťka čalounění na sedáku, jak se opravdu kreslí (bez čalounění 0). */
export function seatFoam(m: Model, c: Cabinet): number {
  const seat = kitBoard(c, KIT_SEAT);
  const own = cabinetCustomParts(m, c).filter((p) => p.mount === 'upholstery' && p.hostId === seat?.id);
  const top = Math.max(0, ...own.map((p) => p.box.z + p.box.dz));
  return seat ? Math.max(0, Math.round(top - seat.z - seat.thickness)) : 0;
}

/** Míry lavice, pultu nebo kusu z volných dílců; null = běžná skříň nebo stůl. */
export function kitState(m: Model, c: Cabinet): KitState | null {
  if (c.kind === 'table') return null;
  if (!c.corpus) {
    const k = cabinetBox(c);
    return { kind: 'parts', width: k.dx, depth: k.dy, height: k.dz };
  }
  const kit = kitOf(c);
  if (!kit) return null;
  const size = { width: c.corpus.width, depth: c.corpus.depth };
  if (kit.kind === 'bench') {
    const [seat, back] = [kitBoard(c, KIT_SEAT), kitBoard(c, KIT_BACK)];
    return {
      ...{
        kind: 'bench',
        ...size,
        seatHeight: topOf(seat?.z ?? c.corpus.height, seat?.thickness ?? 0) + seatFoam(m, c),
      },
      ...{ backHeight: back ? topOf(back.z, back.width) : null, backrest: !!back },
      storage: benchStorageOf(spacesOf(c)),
    };
  }
  const [work, ledge] = [kitBoard(c, KIT_WORKTOP), kitBoard(c, KIT_LEDGE)];
  return {
    ...{ kind: 'counter', ...size, workHeight: topOf(work?.z ?? c.corpus.height, work?.thickness ?? 0) },
    ...{
      ledgeHeight: ledge ? topOf(ledge.z, ledge.thickness) : Math.round(c.corpus.height + kit.ledge),
      ledgeDepth: kit.ledgeDepth,
    },
  };
}
