// Příkazy Zábradlí (S3): railing.create z úseků trasy (schodiště, hrana desky, volně) a railing.createOnStair
// (Revit / Archicad: zábradlí na stranu schodiště). Typy a pravidla ČSN 74 3305 se zkopírují s prvním zábradlím.
import type { Id } from '../../ids/index.ts';
import type { RailingSegment } from '../../railing/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { createRailing, GROUP, RAILING_FIELDS, SEGMENT, type RailingFields } from './shared.ts';

interface CreateParams extends RailingFields {
  storeyId?: Id;
  segments: RailingSegment[];
}

export const railingCreate = defineCommand<CreateParams>({
  name: 'railing.create',
  label: 'Zábradlí',
  description:
    'Vytvoří zábradlí s trasou z úseků segments (za sebou, konce se spojí): strana schodiště, hrana desky ' +
    '(balkon, galerie, okraj otvoru) nebo volná čára v podlaží storeyId. Hostované úseky jdou za hostitelem. ' +
    'Výška madla height (null = podle ČSN 74 3305 z volné hloubky), typ typeId (madlo, sloupky, výplň). ' +
    'Vrací id zábradlí; výšku, délku a kontroly ukáže railing.list.',
  group: GROUP,
  params: S.object(
    { storeyId: S.id, segments: { type: 'array', items: SEGMENT, minItems: 1 }, ...RAILING_FIELDS },
    ['segments'],
  ),
  run(model, p, ctx) {
    const r = createRailing(model, p, ctx.newId, ctx.variant);
    return { model: r.model, created: [r.id] };
  },
});

interface OnStairParams extends RailingFields {
  stairId: Id;
  side: 'left' | 'right' | 'both';
}

export const railingCreateOnStair = defineCommand<OnStairParams>({
  name: 'railing.createOnStair',
  label: 'Zábradlí na schodiště',
  description:
    'Přidá zábradlí na stranu schodiště stairId (side left / right ve směru výstupu, both = obě – dvě ' +
    'zábradlí). Trasa vede souvisle po ramenech i podestách a jde za schodištěm. Vrací id zábradlí.',
  group: GROUP,
  examples: [
    { stairId: 'STAIR_ID', side: 'right' },
    { stairId: 'STAIR_ID', side: 'both' },
  ],
  params: S.object(
    { stairId: S.id, side: S.enumOf(['left', 'right', 'both'], 'strana'), ...RAILING_FIELDS },
    ['stairId', 'side'],
  ),
  run(model, p, ctx) {
    if (!model.stairs?.[p.stairId]) fail('not-found', `Schodiště ${p.stairId} neexistuje`);
    const { stairId, side, ...fields } = p;
    const sides = side === 'both' ? (['left', 'right'] as const) : [side];
    let m = model;
    const created: Id[] = [];
    for (const s of sides) {
      const r = createRailing(
        m,
        { ...fields, segments: [{ kind: 'stair', stairId, side: s }] },
        ctx.newId,
        ctx.variant,
      );
      m = r.model;
      created.push(r.id);
    }
    return { model: m, created };
  },
});
