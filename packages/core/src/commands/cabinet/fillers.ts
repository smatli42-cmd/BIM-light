// Dolištování dotažené podle okolí (připomínka uživatele 2026-12-11 / 6): změří mezeru mezi bokem skříně
// a lícem stěny / sousední skříní (do 300 mm) a mezi vrškem a stropem místnosti a nastaví šířky lišt.
// Ruční šířky: cabinet.setCorpus fillers. Jeden krok Zpět.
import { fittedFillers, FILLER_SIDES, type FillerSide } from '../../cabinet/fillers.ts';
import { rebuildCabinet, spacesOf } from '../../cabinet/spaces.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, fillersOf, GROUP, putCabinet } from './shared.ts';

export const cabinetFitFillers = defineCommand<{ cabinetId: Id; sides?: FillerSide[] }>({
  name: 'cabinet.fitFillers',
  label: 'Dotáhnout dolištování',
  description:
    'Dolištování skříně dotažené podle okolí: sides (left, right, top; výchozí všechny) – bok k líci stěny ' +
    'nebo sousední skříni do 300 mm, vršek ke stropu místnosti. Strana bez mezery zůstane, jak je. Ruční ' +
    'šířky: cabinet.setCorpus fillers.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      sides: { type: 'array', items: S.enumOf(FILLER_SIDES, 'strana'), description: 'strany dolištování' },
    },
    ['cabinetId'],
  ),
  run(model, { cabinetId, sides }) {
    const c = cabinetOf(model, cabinetId);
    if (!c.corpus) fail('invalid', 'Dolištování potřebuje skříň z pomůcky korpus');
    const fillers = fillersOf(fittedFillers(model, c, sides ?? FILLER_SIDES));
    const { fillers: _old, ...rest } = c.corpus;
    const corpus = fillers ? { ...rest, fillers } : rest;
    return { model: putCabinet(model, rebuildCabinet(c, corpus, spacesOf(c))) };
  },
});
