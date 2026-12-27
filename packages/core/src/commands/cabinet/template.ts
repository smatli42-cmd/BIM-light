// Skříň ze šablony (navrh-editor-skrine 2.6, E3): rozměry, sokl a přihrádky šablony na existující skříni
// (poloha a natočení zůstanou). Jeden krok Zpět; ruční a zamčené dílce zůstanou jako u cabinet.setCorpus.
import { CABINET_TEMPLATES, cabinetTemplate, templateCorpus } from '../../cabinet/templates.ts';
import { slidingDefaults } from '../../cabinet/sliding.ts';
import { isKitGen } from '../../cabinet/kit.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { depthFromWall } from './keep-back.ts';
import { BENCH_PATTERN, builtKit, kitMaterials, putKit } from './kit-build.ts';
import { corpusOf, GROUP, putCabinet, withRoleMaterial } from './shared.ts';
import { withTemplateHandles } from './handle-type.ts';
import { cabinetSetUnderside } from './underside.ts';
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

/** Skříň přestavěná podle šablony (poloha a natočení zůstanou); lavice dostane i čalounění. */
export function applyTemplate(model: Model, c: Cabinet, t: CabinetTemplate, ctx: CommandContext): Model {
  if (t.parts) return fromParts(model, c, t, ctx.newId).model;
  // Nová šablona = nové dílce: výřezy vygenerovaných dílců (sifon staré šablony) ani díly lavice a pultu
  // nezůstanou, ruční dílce ano.
  const boards = c.boards
    .filter((b) => !isKitGen(b.gen))
    .map((b) => (b.gen ? (({ cutouts: _, ...x }) => x)(b) : b));
  const base = {
    ...c,
    boards,
    removed: t.removed ?? (t.noBack ? ['back'] : []),
    elevation: t.elevation ?? 0,
    fittings: [],
    ...(t.sliding && { sliding: slidingDefaults(t) }),
  };
  const own = withTemplateHandles(model, ctx, t.spaces);
  const got = kitMaterials(own.model, base, t.kit ?? null, ctx);
  const built = builtKit(got.cabinet, templateCorpus(t), own.spaces, t.kit ?? null);
  return putKit(got.model, t.siphon ? withSiphon(built) : built, BENCH_PATTERN, ctx);
}

/** Kolečka nebo nožky šablony; až po rozměrech, celková výška kusu se jimi nezmění. */
export const onUnderside = (model: Model, id: Id, t: CabinetTemplate, ctx: CommandContext): Model =>
  t.underside ? cabinetSetUnderside.run(model, { cabinetId: id, kind: t.underside }, ctx).model : model;

export const cabinetFromTemplate = defineCommand<{ cabinetId: Id; template: string }>({
  name: 'cabinet.fromTemplate',
  label: 'Skříň ze šablony',
  description:
    'Nastaví skříni rozměry, sokl a rozdělení přihrádek ze šablony (template: ' +
    CABINET_TEMPLATES.map((t) => `${t.key} = ${t.name}`).join(', ') +
    '; pedestal = zásuvkový kontejner pod stůl, výška i s kolečky; shelf-wall = police na 2 konzolích, shelf-floating = plovoucí police 35 mm na skrytých trnech, open-back = regál bez zad, sliding = posuvné dveře přes celé čelo, wall-panel = šatní deska na stěnu s háčky, zrcadlem a poličkou – skříň bez korpusu z dílců a kování (cabinet.addFitting); bench = lavice s čalouněným sedákem a opěrákem, counter = recepční pult s pracovní a zvýšenou návštěvnickou deskou, top-supports = volná deska na podpěrách; kitchen-sink má nosné lišty místo stropu, falešné čelo nahoře, dole zásuvku zkrácenou před sifon a výřez pro sifon v zádech). Poloha a natočení zůstanou (u stěny drží záda), horní kuchyňská dostane spodek 1450 mm nad podlahou, ostatní stojí na podlaze. ' +
    'Vše jde pak změnit (lavici, pult a kus z dílců cabinet.setKit). Nový kus ze šablony rovnou s rozměry vloží cabinet.createFromTemplate.',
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
    const next = onUnderside(applyTemplate(model, c, t, ctx), cabinetId, t, ctx);
    return { model: depthFromWall(model, next, cabinetId) };
  },
});
