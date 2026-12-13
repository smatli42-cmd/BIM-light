// Skříň ze šablony (navrh-editor-skrine 2.6, E3): rozměry, sokl a přihrádky šablony na existující skříni
// (poloha a natočení zůstanou). Jeden krok Zpět; ruční a zamčené dílce zůstanou jako u cabinet.setCorpus.
import { CABINET_TEMPLATES, cabinetTemplate, templateCorpus } from '../../cabinet/templates.ts';
import { rebuildCabinet, spacesProblem } from '../../cabinet/spaces.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, checkCorpus, GROUP, putCabinet } from './shared.ts';
import { siphonCutout } from '../cutout/cutout.ts';
import type { Cabinet } from '../../cabinet/types.ts';

/** Šablona pod dřez: výřez pro sifon v zádech (ruční výřez, přestavba ho drží podle klíče dílce). */
function withSiphon(c: Cabinet): Cabinet {
  const boards = c.boards.map((b) =>
    b.role === 'back' && !b.cutouts?.length ? { ...b, cutouts: [siphonCutout(b, 'v1')] } : b,
  );
  return { ...c, boards };
}

export const cabinetFromTemplate = defineCommand<{ cabinetId: Id; template: string }>({
  name: 'cabinet.fromTemplate',
  label: 'Skříň ze šablony',
  description:
    'Nastaví skříni rozměry, sokl a rozdělení přihrádek ze šablony (template: ' +
    CABINET_TEMPLATES.map((t) => `${t.key} = ${t.name}`).join(', ') +
    '; kitchen-sink má nosné lišty místo stropu, falešné čelo nahoře, dole zásuvku zkrácenou před sifon a výřez pro sifon v zádech). Poloha a natočení zůstanou, horní kuchyňská dostane spodek 1450 mm nad podlahou, ostatní stojí na podlaze. ' +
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
    // Nová šablona = nové dílce: výřezy vygenerovaných dílců (sifon staré šablony) nezůstanou, ruční dílce ano.
    const boards = c.boards.map((b) => (b.gen ? (({ cutouts: _, ...x }) => x)(b) : b));
    const base = { ...c, boards, removed: [], elevation: t.elevation ?? 0 };
    const built = rebuildCabinet(base, corpus, t.spaces);
    return { model: putCabinet(model, t.siphon ? withSiphon(built) : built) };
  },
});
