// Na čem stojí dno korpusu: kolečka, nožky, nohy z AI nebo podnož pod dnem (cabinet.setUnderside).
import type { Id } from '../ids/index.ts';
import type { FittingKind } from '../cabinet/fittings.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { FEET_OFFSET, UNDER_INSET, withFrontInset } from '../cabinet/under-inset.ts';

export type UndersideKind = Extract<FittingKind, 'caster' | 'foot' | 'base'>;
export const UNDERSIDE_HEIGHT: Readonly<Record<UndersideKind, number>> = { caster: 75, foot: 100, base: 100 };

export interface Underside {
  readonly fittingId: string;
  readonly kind: UndersideKind;
  readonly height: number;
  readonly count: number;
  /** Tvar z AI (typ ze šablony). */
  readonly typeId?: Id;
  /** Od předku, zad a boku dna (mm): kolečko a nožka k ose, tvar z AI ke kraji. */
  readonly front: number;
  readonly rear: number;
  readonly side: number;
}

export const bottomBoard = (c: Cabinet): Board | undefined => c.boards.find((b) => b.gen === 'bottom');

/** Kolečka, nožky nebo podnož pod dnem; null = skříň stojí na soklu nebo na zemi. */
export function undersideOf(c: Cabinet): Underside | null {
  const host = bottomBoard(c)?.id;
  const f = c.fittings?.find((x) => x.host === host && ['caster', 'foot', 'base'].includes(x.kind));
  if (!f) return null;
  const kind = f.kind as UndersideKind;
  const at = f.inset ?? {};
  const usual = f.typeId ? FEET_OFFSET : UNDER_INSET;
  return {
    ...{ fittingId: f.id, kind, height: f.height ?? UNDERSIDE_HEIGHT[kind] },
    count: f.count ?? (kind === 'base' ? 1 : 4),
    ...(f.typeId && { typeId: f.typeId }),
    front: withFrontInset(c, f).inset?.bottom ?? usual,
    rear: at.top ?? usual,
    side: at.left ?? usual,
  };
}
