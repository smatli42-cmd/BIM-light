// Příkaz stair.details (K5b, navrh-schodiste-2 část 5.1 „detail nástupu a výstupu“): dva krátké řezy
// v měřítku 1 : 20 a jemné podrobnosti (všechny vrstvy skladby schodiště i podlahy) – nástup s podlahou před
// ním a výstup s napojením na strop (Rozhodl Code 150). Jsou to běžné řezy projektu (section.update / delete);
// opakované volání vrátí detail, který už schodiště má, a další nezakládá (fronta K5b-2).
import type { Id } from '../../ids/index.ts';
import { stairDetailAt, stairDetailLines, type StairDetailLine } from '../../stair/detail-place.ts';
import type { Model } from '../../model/types.ts';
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

/** Detail, který už na tomto místě je (název a řez přes nástup / výstup); jiné zadané měřítko = nový. */
const existing = (m: Model, l: StairDetailLine, scale?: number): Id | undefined =>
  Object.values(m.sections).find(
    (x) =>
      x.kind === 'section' &&
      x.name.endsWith(NAMES[l.which]) &&
      (scale === undefined || x.scale === scale) &&
      stairDetailAt(l, x),
  )?.id;

export const stairDetails = defineCommand<Params>({
  name: 'stair.details',
  label: 'Detaily nástupu a výstupu',
  description:
    'Založí detaily schodiště stairId: krátké řezy po výstupní čáře přes první tři stupně a podlahu před ' +
    'nástupem („Řez X – detail nástupu“) a přes poslední tři stupně a podlahu za výstupem („detail ' +
    'výstupu“), výška oříznutá rozsahem řezu, měřítko 1 : 20 (scale), jemná podrobnost. which = both ' +
    '(výchozí), start, end. Detail, který schodiště na tom místě už má, se nezakládá znovu – vrátí se jeho ' +
    'id (jiné scale = nový). Vrací id řezů.',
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
      const old = existing(model, l, p.scale);
      if (old) {
        created.push(old);
        continue;
      }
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
