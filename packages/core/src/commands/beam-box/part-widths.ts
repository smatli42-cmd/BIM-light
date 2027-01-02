// Ruční šířka zvlášť pro každou část kaslíku (beamBox.update, partWidths).
import { beamsKey } from '../../beam-box/parts.ts';
import { setPart } from '../../beam-box/part-widths.ts';
import { solveBox } from '../../beam-box/solve.ts';
import { BOX_WIDTH, type BeamBox } from '../../beam-box/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';
import { AUTO } from './shared.ts';

export interface PartWidthProp {
  beamIds: Id[];
  width: number | typeof AUTO;
}

export const PART_WIDTHS_SCHEMA = {
  type: 'array' as const,
  minItems: 1,
  description:
    'šířka jen pro některé části kaslíku; část určují trámy, které v ní leží (beamBox.list, parts.beamIds). Nezadaná část ' +
    'zůstane, auto = podle trámu',
  items: S.object(
    {
      beamIds: { type: 'array', items: S.id, minItems: 1, description: 'všechny trámy v té části' },
      width: {
        description: 'vnější šířka části (mm), rozdíl se rozdělí na obě strany; auto = podle trámu',
        oneOf: [
          { type: 'number' as const, minimum: BOX_WIDTH.min, maximum: BOX_WIDTH.max },
          { type: 'string' as const, enum: [AUTO] },
        ],
      },
    },
    ['beamIds', 'width'],
  ),
};

/** Zapíše šířky částí. Měl-li kaslík jednu ruční šířku, nezadané části si ji nechají. */
export function withParts(m: Model, box: BeamBox, list: readonly PartWidthProp[]): BeamBox {
  if (box.host.kind === 'axis') return fail('invalid', 'Kaslík bez trámu má jen jednu šířku');
  const { width: whole, ...bare } = box;
  const parts = solveBox(m, bare)?.parts ?? [];
  const start = whole === undefined ? bare : parts.reduce<BeamBox>((b, p) => setPart(b, p, whole), bare);
  return list.reduce<BeamBox>((b, { beamIds, width }) => {
    const key = beamsKey(beamIds);
    const part = parts.find((p) => p.sets.some((ids) => beamsKey(ids) === key));
    if (!part) return fail('invalid', 'Část kaslíku s těmito trámy není; části vypíše beamBox.list (parts)');
    return setPart(b, part, width === AUTO ? null : width);
  }, start);
}
