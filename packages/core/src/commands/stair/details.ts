// Příkaz stair.details (K5b, navrh-schodiste-2 část 5.1 „detail nástupu a výstupu“): dva krátké řezy
// v měřítku 1 : 20 a jemné podrobnosti (všechny vrstvy skladby schodiště i podlahy) – nástup s podlahou před
// ním a výstup s napojením na strop (Rozhodl Code 150). Jsou to běžné řezy projektu (section.update / delete).
import type { Id } from '../../ids/index.ts';
import { stairDetailLines } from '../../stair/detail-place.ts';
import { S } from '../schema.ts';
import { newSection } from '../section/shape.ts';
import { putSection } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, stairOf } from './shared.ts';

interface Params {
  stairId: Id;
  which?: 'both' | 'start' | 'end';
  scale?: number;
}

const NAMES = { start: 'detail nástupu', end: 'detail výstupu' } as const;

export const stairDetails = defineCommand<Params>({
  name: 'stair.details',
  label: 'Detaily nástupu a výstupu',
  description:
    'Založí detaily schodiště stairId: krátké řezy po výstupní čáře přes první tři stupně a podlahu před ' +
    'nástupem („Řez X – detail nástupu“) a přes poslední tři stupně a podlahu za výstupem („detail ' +
    'výstupu“), výška oříznutá rozsahem řezu, měřítko 1 : 20 (scale), jemná podrobnost. which = both ' +
    '(výchozí), start, end. Vrací id řezů.',
  group: GROUP,
  examples: [{ stairId: 'STAIR_ID' }, { stairId: 'STAIR_ID', which: 'end', scale: 10 }],
  params: S.object(
    {
      stairId: S.id,
      which: { type: 'string', enum: ['both', 'start', 'end'], description: 'které detaily (výchozí oba)' },
      scale: S.number('měřítko (jmenovatel), výchozí 20', { exclusiveMinimum: 0 }),
    },
    ['stairId'],
  ),
  run(model, p, ctx) {
    const s = stairOf(model, p.stairId);
    const which = p.which ?? 'both';
    const lines = stairDetailLines(model, s).filter((l) => which === 'both' || which === l.which);
    if (!lines.length) fail('invalid', 'Schodiště nejde postavit – detail nejde vést');
    let m = model;
    const created: Id[] = [];
    for (const l of lines) {
      const id = ctx.newId();
      const sec = newSection(m, id, 'section', {
        points: [...l.points],
        direction: 'left',
        depth: l.depth,
        range: l.range,
        scale: p.scale ?? 20,
      });
      const named = {
        ...sec,
        name: `${sec.name} – ${NAMES[l.which]}`,
        local: { ...sec.local, detail: 'fine' as const },
      };
      m = putSection(m, named);
      created.push(id);
    }
    return { model: m, created };
  },
});
