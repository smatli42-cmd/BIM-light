// Na čem stojí dno korpusu: kolečka, nožky, nohy z AI nebo podnož pod dnem (cabinet.setUnderside).
import type { Id } from '../ids/index.ts';
import type { FittingKind } from '../cabinet/fittings.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';

export type UndersideKind = Extract<FittingKind, 'caster' | 'foot' | 'base'>;
export const UNDERSIDE_HEIGHT: Readonly<Record<UndersideKind, number>> = { caster: 75, foot: 100, base: 100 };

export interface Underside {
  readonly fittingId: string;
  readonly kind: UndersideKind;
  readonly height: number;
  readonly count: number;
  /** Tvar z AI (typ ze šablony) a mezera od kraje dna. */
  readonly typeId?: Id;
  readonly offset?: number;
}

export const bottomBoard = (c: Cabinet): Board | undefined => c.boards.find((b) => b.gen === 'bottom');

/** Kolečka, nožky nebo podnož pod dnem; null = skříň stojí na soklu nebo na zemi. */
export function undersideOf(c: Cabinet): Underside | null {
  const host = bottomBoard(c)?.id;
  const f = c.fittings?.find((x) => x.host === host && ['caster', 'foot', 'base'].includes(x.kind));
  if (!f) return null;
  const kind = f.kind as UndersideKind;
  return {
    ...{ fittingId: f.id, kind, height: f.height ?? UNDERSIDE_HEIGHT[kind] },
    count: f.count ?? (kind === 'base' ? 1 : 4),
    ...(f.typeId && { typeId: f.typeId }),
    ...(f.offset !== undefined && { offset: f.offset }),
  };
}
