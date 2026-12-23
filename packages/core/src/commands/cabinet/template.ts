// Skříň ze šablony (navrh-editor-skrine 2.6, E3): rozměry, sokl a přihrádky šablony na existující skříni
// (poloha a natočení zůstanou). Jeden krok Zpět; ruční a zamčené dílce zůstanou jako u cabinet.setCorpus.
import { CABINET_TEMPLATES, cabinetTemplate, templateCorpus } from '../../cabinet/templates.ts';
import { cabinetSlidingProblem } from '../../cabinet/sliding.ts';
import { rebuildCabinet, spacesProblem } from '../../cabinet/spaces.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkCorpus, corpusOf, GROUP, putCabinet, withRoleMaterial } from './shared.ts';
import { withTemplateHandles } from './handle-type.ts';
import { siphonCutout } from '../cutout/cutout.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { CabinetTemplate } from '../../cabinet/templates.ts';
import type { IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';

/** Šablona pod dřez: výřez pro sifon v zádech (ruční výřez, přestavba ho drží podle klíče dílce). */
function withSiphon(c: Cabinet): Cabinet {
  const boards = c.boards.map((b) =>
    b.role === 'back' && !b.cutouts?.length ? { ...b, cutouts: [siphonCutout(b, 'v1')] } : b,
  );
  return { ...c, boards };
}

/**
 * Šablona z dílců (police, deska na stěnu – E4b): skříň bez korpusu a přihrádek, dílce a kování ze šablony
 * (všechny dosavadní dílce se nahradí). Materiály rolí obkladová deska, zrcadlo a sklo se načtou z knihovny.
 */
function fromParts(model: Model, c: Cabinet, t: CabinetTemplate, newId: IdGenerator) {
  let m = model;
  let cab = c;
  for (const role of new Set((t.parts ?? []).map((p) => p.role))) {
    const got = withRoleMaterial(m, cab, role, newId);
    [m, cab] = [got.model, got.cabinet];
  }
  const boards = (t.parts ?? []).map((p, i) => ({ id: `d${i + 1}`, ...p }));
  const fittings = (t.fittings ?? []).map((f, i) => ({ ...f, id: `k${i + 1}`, host: `d${f.host + 1}` }));
  // S korpusem mizí i to, co na jeho dílcích a přihrádkách stálo (čela, posuv, lišty, ohýbané desky, kóty k dílcům).
  const { corpus: _c, spaces: _s, fronts: _f, sliding: _sl, ...body } = cab;
  const { profileParts: _p, bentBoards: _b, slatClads: _l, dims: old, ...rest } = body;
  const free = old?.filter((d) => !d.anchors?.some(Boolean));
  const dims = free?.length ? { dims: free } : {};
  const out: Cabinet = { ...rest, ...dims, boards, fittings, removed: [], elevation: t.elevation ?? 0 };
  return { model: putCabinet(m, out) };
}

export const cabinetFromTemplate = defineCommand<{ cabinetId: Id; template: string }>({
  name: 'cabinet.fromTemplate',
  label: 'Skříň ze šablony',
  description:
    'Nastaví skříni rozměry, sokl a rozdělení přihrádek ze šablony (template: ' +
    CABINET_TEMPLATES.map((t) => `${t.key} = ${t.name}`).join(', ') +
    '; shelf-wall = police na 2 konzolích, shelf-floating = plovoucí police 35 mm na skrytých trnech, open-back = regál bez zad, wall-panel = šatní deska na stěnu s háčky, zrcadlem a poličkou – skříň bez korpusu z dílců a kování (cabinet.addFitting); kitchen-sink má nosné lišty místo stropu, falešné čelo nahoře, dole zásuvku zkrácenou před sifon a výřez pro sifon v zádech). Poloha a natočení zůstanou, horní kuchyňská dostane spodek 1450 mm nad podlahou, ostatní stojí na podlaze. ' +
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
  run(model, { cabinetId, template }, ctx) {
    const c = corpusOf(model, cabinetId);
    const t = cabinetTemplate(template) ?? fail('not-found', `Šablona ${template} není`);
    if (t.parts) return fromParts(model, c, t, ctx.newId);
    const corpus = templateCorpus(t);
    checkCorpus(corpus, c.roles);
    const why = spacesProblem(corpus, t.spaces, c.roles) ?? cabinetSlidingProblem({ ...c, corpus });
    if (why) fail('invalid', why);
    // Nová šablona = nové dílce: výřezy vygenerovaných dílců (sifon staré šablony) nezůstanou, ruční dílce ano.
    const boards = c.boards.map((b) => (b.gen ? (({ cutouts: _, ...x }) => x)(b) : b));
    const base = {
      ...c,
      boards,
      removed: t.noBack ? ['back'] : [],
      elevation: t.elevation ?? 0,
      fittings: [],
    };
    const own = withTemplateHandles(model, ctx, t.spaces);
    const built = rebuildCabinet(base, corpus, own.spaces);
    return { model: putCabinet(own.model, t.siphon ? withSiphon(built) : built) };
  },
});
