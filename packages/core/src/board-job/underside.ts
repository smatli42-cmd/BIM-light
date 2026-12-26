// Na čem stojí dno korpusu: kolečka nebo nožky pod dnem (cabinet.setUnderside).
import { UNDER_INSET, type FittingKind } from '../cabinet/fittings.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';

export type UndersideKind = Extract<FittingKind, 'caster' | 'foot'>;
export const UNDERSIDE_HEIGHT: Readonly<Record<UndersideKind, number>> = { caster: 75, foot: 100 };

export interface Underside {
  readonly fittingId: string;
  readonly kind: UndersideKind;
  readonly height: number;
  readonly count: number;
  /** Osa kolečka nebo nožky od předku, zad a boku dna (mm). */
  readonly front: number;
  readonly rear: number;
  readonly side: number;
}

export const bottomBoard = (c: Cabinet): Board | undefined => c.boards.find((b) => b.gen === 'bottom');

/** Kolečka nebo nožky pod dnem; null = skříň stojí na soklu nebo na zemi. */
export function undersideOf(c: Cabinet): Underside | null {
  const host = bottomBoard(c)?.id;
  const f = c.fittings?.find((x) => x.host === host && (x.kind === 'caster' || x.kind === 'foot'));
  if (!f) return null;
  const kind = f.kind as UndersideKind;
  const at = f.inset ?? {};
  return {
    ...{ fittingId: f.id, kind, height: f.height ?? UNDERSIDE_HEIGHT[kind], count: f.count ?? 4 },
    front: at.bottom ?? UNDER_INSET,
    rear: at.top ?? UNDER_INSET,
    side: at.left ?? UNDER_INSET,
  };
}
