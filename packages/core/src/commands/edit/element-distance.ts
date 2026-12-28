// Příkaz: odstup prvku na jedné straně (klik na číslo dočasné kóty, standard ručního kreslení 2.6): trám, sloupek,
// schodiště, vpusť, elektro, střešní okno, vikýř, volné zábradlí, střecha, 2D kresba, text a značka. Prvek se posune stejně jako tažením (základ 6), soused stojí (základ 25).
import {
  dimElement,
  elementGaps,
  elementMoveEffects,
  gapAllowsZero,
  moveToGap,
} from '../../element-dims/index.ts';
import type { Id } from '../../ids/index.ts';
import { PIECE_SIDES, type PieceSide } from '../../temp-dims/types.ts';
import { dormerUpdate } from '../dormer/edit.ts';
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
  label: 'Odstup prvku',
  description:
    'Posune v půdorysu trám, sloupek, schodiště, vpusť, elektro prvek, střešní okno, vikýř, volné zábradlí, ' +
    'střechu, 2D kresbu (čára, křivka, šrafa, text, popiska), značku nebo zařizovací předmět uchycený na stěnu tak, aby dočasná kóta na straně side měla ' +
    'hodnotu value (mm). Trám a sloupek se měří od osy k ose rovnoběžného trámu (sloupku) nebo k líci stěny, ' +
    'value > 0; schodiště od obrysu ke stěně nebo sousedovi, 0 = přirazit. Strany: trám left / right při ' +
    'pohledu od začátku ke konci osy, sloupek left / right / front / back podle průřezu, schodiště ve směru ' +
    'výstupu (front = před nástupem). Platí pravidla tažení: vazba trámu na zeď, střechu nebo jiné trámy se ' +
    'zruší, trám krovu se zamkne; se schodištěm jde otvor ve stropě i zábradlí. Od osy (value > 0) se měří i ' +
    'vpusť a svítidlo (left / right / front / back na výkrese), prvek na stěně jen left / right po stěně při ' +
    'pohledu na ni a volné zábradlí left / right od nejdelšího úseku (posune se celá trasa). Střešní okno se ' +
    'měří v rovině střechy: left / right po okapu, front k okapu a back ke hřebeni ve skutečné délce po sklonu; ' +
    'vikýř (id vikýře nebo jeho dílu) jen left / right podél okapu; 0 = přirazit. Střecha se měří ' +
    'od referenční čáry ven; čára jen kolmo, uzavřený tvar od obrysu, oblouk a kružnice od obálky, text, ' +
    'popiska a výkresová značka od vložného bodu. Předmět na stěně jen left / right: osa od rohu, od osy sousedního ' +
    'předmětu nebo od kraje vany a skříně, value > 0. Soused stojí. Strany a hodnoty ' +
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
    const e =
      dimElement(model, p.elementId) ?? fail('not-found', `Prvek ${p.elementId} dočasné kóty odstupu nemá`);
    if (p.value === 0 && !gapAllowsZero(e.kind))
      fail('invalid', 'Prvek se měří od osy – odstup musí být větší než 0');
    const gap =
      elementGaps(model, p.elementId).find((g) => g.side === p.side) ??
      fail('not-found', `${SIDES[p.side]} se není k čemu měřit, nebo se tam prvek dotýká souseda`);
    const effects = elementMoveEffects(model, p.elementId);
    return {
      model: moveToGap(
        model,
        e,
        gap,
        p.value,
        ctx,
        (dormerId, along) => dormerUpdate.run(model, { dormerId, along }, ctx).model,
      ),
      ...(effects.length && { notes: [`${effects.join('. ')}.`] }),
    };
  },
});

export const ELEMENT_DISTANCE_COMMANDS = [elementSetDistance];
