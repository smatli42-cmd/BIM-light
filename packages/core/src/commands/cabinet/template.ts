// Skříň ze šablony (navrh-editor-skrine 2.6, E3): rozměry, sokl a přihrádky šablony na existující skříni
// (poloha a natočení zůstanou). Jeden krok Zpět; ruční a zamčené dílce zůstanou jako u cabinet.setCorpus.
import { CABINET_TEMPLATES, cabinetTemplate, templateCorpus } from '../../cabinet/templates.ts';
import { rebuildCabinet, spacesProblem } from '../../cabinet/spaces.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, checkCorpus, GROUP, putCabinet } from './shared.ts';

export const cabinetFromTemplate = defineCommand<{ cabinetId: Id; template: string }>({
  name: 'cabinet.fromTemplate',
  label: 'Skříň ze šablony',
  description:
    'Nastaví skříni rozměry, sokl a rozdělení přihrádek ze šablony (template: ' +
    CABINET_TEMPLATES.map((t) => `${t.key} = ${t.name}`).join(', ') +
    '). Poloha a natočení zůstanou, horní kuchyňská dostane spodek 1450 mm nad podlahou, ostatní stojí na podlaze. ' +
    'Vše jde pak změnit.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      template: S.enumOf(
        CABINET_TEMPLATES.map((t) => t.key),
        'klíč šablony',
      ),
    },
    ['cabinetId', 'template'],
  ),
  run(model, { cabinetId, template }) {
    const c = cabinetOf(model, cabinetId);
    const t = cabinetTemplate(template) ?? fail('not-found', `Šablona ${template} není`);
    const corpus = templateCorpus(t);
    checkCorpus(corpus, c.roles);
    const why = spacesProblem(corpus, t.spaces, c.roles);
    if (why) fail('invalid', why);
    const base = { ...c, removed: [], elevation: t.elevation ?? 0 };
    return { model: putCabinet(model, rebuildCabinet(base, corpus, t.spaces)) };
  },
});
