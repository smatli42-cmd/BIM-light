// Příkaz: odstup nábytku od stěny nebo souseda na jedné straně (klik na číslo dočasné kóty, standard ručního
// kreslení 2.6). Hýbe se jen vybraný kus nebo celá sestava, soused stojí (základ 25).
import { furnitureGaps, gapShift, pieceGaps } from '../../furniture-dims/gaps.ts';
import { pieceObstacles } from '../../furniture-dims/obstacles.ts';
import { dimPiece, pieceLock, pieceSelection } from '../../furniture-dims/piece.ts';
import { OPPOSITE_SIDE, PIECE_SIDES, type DimPiece, type PieceSide } from '../../furniture-dims/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { moveSelection } from '../../transform/registry.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const SIDE_NAMES: Readonly<Record<PieceSide, string>> = {
  left: 'vlevo',
  right: 'vpravo',
  front: 'před čelem',
  back: 'za zády',
};

/** Kus uložený na ploše na ní po posunu zůstane celý: dál než k protější hraně nejde. */
function keepOnHost(m: Model, p: DimPiece, side: PieceSide, by: number) {
  if (!p.mount || by <= 0) return;
  const edges = pieceObstacles(m, p).filter((o) => o.target.kind === 'host');
  const room = pieceGaps(p, edges).find((g) => g.side === OPPOSITE_SIDE[side])?.value ?? 0;
  if (by > room + 0.5)
    fail('invalid', `Kus by vyšel z desky, na které leží – na druhé straně zbývá ${Math.round(room)} mm`);
}

export const furnitureSetDistance = defineCommand<{ elementId: Id; side: PieceSide; value: number }>({
  name: 'furniture.setDistance',
  label: 'Odstup nábytku',
  description:
    'Posune kus nábytku (skříň, stůl, předmět, pracovní desku se skříňkami) nebo celou nábytkovou sestavu tak, ' +
    'aby dočasná kóta na straně side (left / right / front / back v osách kusu při pohledu na čelo) k nejbližšímu ' +
    'líci stěny nebo sousednímu nábytku měla hodnotu value (mm, 0 = přirazit). Kus na desce se měří k jejím ' +
    'hranám a zůstane na ní. Soused stojí. Viz dotaz furniture.tempDimensions.',
  group: 'Nábytek',
  params: S.object(
    {
      elementId: S.id,
      side: { type: 'string', enum: [...PIECE_SIDES] },
      value: { type: 'number', minimum: 0 },
    },
    ['elementId', 'side', 'value'],
  ),
  run(model, p, ctx) {
    const piece = dimPiece(model, p.elementId) ?? fail('not-found', `Nábytek ${p.elementId} neexistuje`);
    const lock = pieceLock(model, p.elementId);
    if (lock) fail('invalid', lock);
    const gap =
      furnitureGaps(model, piece).find((g) => g.side === p.side) ??
      fail('not-found', `${SIDE_NAMES[p.side]} se kus něčeho dotýká, nebo tam není stěna ani nábytek`);
    keepOnHost(model, piece, p.side, p.value - gap.value);
    const v = gapShift(gap, p.value);
    return { model: moveSelection(model, pieceSelection(model, p.elementId), { ...v, z: 0 }, ctx) };
  },
});

export const FURNITURE_DISTANCE_COMMANDS = [furnitureSetDistance];
