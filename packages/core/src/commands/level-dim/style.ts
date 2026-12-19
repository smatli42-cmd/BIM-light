// Výplň praporku výškové kóty ve stylu (ČSN 01 3420 vs. vzor Arditu): podle ČSN je relativní kóta nevyplněná
// a absolutní plná; styl může kreslit všechny plné (jako Ardit). Značky úrovní podlaží na koncích čar.
import type { Id } from '../../ids/index.ts';
import { styleOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { setDisplay } from '../../model/update.ts';
import { STOREY_LEVEL_ENDS, type StoreyLevelEnds } from '../../section/storey-mark.ts';

export const styleSetLevelMarkFill = defineCommand<{ styleId: Id; filled: boolean }>({
  name: 'style.setLevelMarkFill',
  label: 'Plné výškové kóty',
  description:
    'Výšková kóta v řezech se stylem: filled = true kreslí trojúhelník vždy plný (vzor Arditu), false = podle ' +
    'ČSN 01 3420 (relativní nevyplněná, absolutní plná).',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id, filled: { type: 'boolean' } }, ['styleId', 'filled']),
  run(model, p) {
    const { levelMarkFilled: _old, ...style } = styleOf(model, p.styleId);
    const next = p.filled ? { ...style, levelMarkFilled: true } : style;
    const d = model.display;
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [style.id]: next } }) };
  },
});

export const styleSetStoreyLevelEnds = defineCommand<{ styleId: Id; ends: StoreyLevelEnds }>({
  name: 'style.setStoreyLevelEnds',
  label: 'Značky úrovní podlaží',
  description:
    'Řezy a pohledy se stylem: na kterém konci čáry úrovně podlaží je značka (praporek, název a výška, ' +
    'vzor Revit Levels) – left, right, nebo both (výchozí).',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id, ends: S.enumOf(STOREY_LEVEL_ENDS, 'left / right / both') }, [
    'styleId',
    'ends',
  ]),
  run(model, p) {
    const { storeyLevelEnds: _old, ...style } = styleOf(model, p.styleId);
    const next = p.ends === 'both' ? style : { ...style, storeyLevelEnds: p.ends };
    const d = model.display;
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [style.id]: next } }) };
  },
});
