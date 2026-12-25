// Oprava k varování „pas neleží pod stěnou“ a meze kontroly základů v projektu (návrh 3.12).
import { foundationRules } from '../../footing/check.ts';
import type { FoundationRules } from '../../footing/types.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { alignedToWall } from './edit.ts';
import { GROUP } from './shared.ts';

export const footingAlignToWall = defineCommand<{ footingIds: Id[] }>({
  name: 'footing.alignToWall',
  label: 'Vrátit základ pod stěnu nebo sloupek',
  description:
    'Vrátí pasy pod nosnou vrstvu stěny: zruší ruční osu a odsazení (platí zase osa typu), samostatný pas znovu ' +
    'naváže na stěnu, pod kterou leží. Patku stejně vrátí pod osu sloupku. Vlastní rozměry a výšky zůstanou. Oprava varování footingOffset z model.check.',
  group: GROUP,
  examples: [{ footingIds: ['FOOTING_ID'] }],
  params: S.object(
    { footingIds: { type: 'array', minItems: 1, items: S.id, description: 'základy (foundation.list)' } },
    ['footingIds'],
  ),
  run(model, p, ctx) {
    return { model: p.footingIds.reduce((x, id) => alignedToWall(x, id, ctx), model) };
  },
});

const LIMIT = { minimum: 0, maximum: 10000 };

export const projectSetFoundationRules = defineCommand<Partial<FoundationRules>>({
  name: 'project.setFoundationRules',
  label: 'Kontroly základů',
  description:
    'Nastaví meze kontroly základů (mm): depthOuter = nejmenší hloubka základové spáry pod upraveným terénem u obvodové stěny ' +
    '(výchozí 800), depthInner = totéž uvnitř domu (500), overhang = nejmenší přesah pasu přes nosnou vrstvu ' +
    'stěny (100), opening = nejmenší vzdálenost prostupu od spáry, rohu a odskoku (100). Neuvedené hodnoty zůstanou. Program jen hlídá zadané číslo, rozměry a únosnost posoudí statik.',
  group: 'Projekt',
  examples: [{ depthOuter: 1000 }],
  params: S.object(
    {
      depthOuter: S.number('hloubka u obvodu (mm)', LIMIT),
      depthInner: S.number('hloubka uvnitř (mm)', LIMIT),
      overhang: S.number('přesah pasu (mm)', LIMIT),
      opening: S.number('beton kolem prostupu (mm)', LIMIT),
    },
    [],
  ),
  run(model, p) {
    const next = { ...foundationRules(model), ...p };
    return { model: { ...model, project: { ...model.project, foundationRules: next } } };
  },
});
