// Příkaz: odstup trámu, sloupku nebo schodiště na jedné straně (klik na číslo dočasné kóty, standard ručního
// kreslení 2.6). Prvek se posune stejně jako tažením (základ 6), soused stojí (základ 25).
import { dimElementKind, elementGaps, elementMoveEffects, gapAllowsZero } from '../../element-dims/index.ts';
import type { Id } from '../../ids/index.ts';
import { gapShift } from '../../temp-dims/gaps.ts';
import { PIECE_SIDES, type PieceSide } from '../../temp-dims/types.ts';
import { moveSelection } from '../../transform/registry.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const SIDES: Readonly<Record<PieceSide, string>> = {
  left: 'vlevo',
  right: 'vpravo',
  front: 'vpředu',
  back: 'vzadu',
};

export const elementSetDistance = defineCommand<{ elementId: Id; side: PieceSide; value: number }>({
  name: 'element.setDistance',
  label: 'Odstup trámu nebo schodiště',
  description:
    'Posune v půdorysu trám, sloupek nebo celé schodiště kolmo tak, aby dočasná kóta na straně side měla ' +
    'hodnotu value (mm). Trám a sloupek se měří od osy k ose rovnoběžného trámu (sloupku) nebo k líci stěny, ' +
    'value > 0; schodiště od obrysu ke stěně nebo sousedovi, 0 = přirazit. Strany: trám left / right při ' +
    'pohledu od začátku ke konci osy, sloupek left / right / front / back podle průřezu, schodiště ve směru ' +
    'výstupu (front = před nástupem). Platí pravidla tažení: vazba trámu na zeď, střechu nebo jiné trámy se ' +
    'zruší, trám krovu se zamkne; se schodištěm jde otvor ve stropě i zábradlí. Soused stojí. Strany a hodnoty ' +
    'vrací dotaz element.tempDimensions; nábytek má furniture.setDistance.',
  group: 'Úpravy',
  params: S.object(
    {
      elementId: S.id,
      side: { type: 'string', enum: [...PIECE_SIDES] },
      value: { type: 'number', minimum: 0 },
    },
    ['elementId', 'side', 'value'],
  ),
  run(model, p, ctx) {
    const kind =
      dimElementKind(model, p.elementId) ?? fail('not-found', `Trám ani schodiště ${p.elementId} neexistuje`);
    if (p.value === 0 && !gapAllowsZero(kind))
      fail('invalid', 'Trám se měří od osy – odstup musí být větší než 0');
    const gap =
      elementGaps(model, p.elementId).find((g) => g.side === p.side) ??
      fail('not-found', `${SIDES[p.side]} se není k čemu měřit, nebo se tam prvek dotýká souseda`);
    const v = { ...gapShift(gap, p.value), z: 0 };
    const sel = kind === 'beam' ? { beamIds: [p.elementId] } : { stairIds: [p.elementId] };
    const effects = elementMoveEffects(model, p.elementId);
    return {
      model: moveSelection(model, sel, v, ctx),
      ...(effects.length && { notes: [`${effects.join('. ')}.`] }),
    };
  },
});

export const ELEMENT_DISTANCE_COMMANDS = [elementSetDistance];
