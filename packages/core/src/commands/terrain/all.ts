// Příkazy terénu etapy T1a (navrh-teren kap. 7): vložit, upravit, smazat a měnit zdroje. Stahování není příkaz –
// data přinese průvodce nebo AI a projekt se mění až tady, jedním krokem Zpět.
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Georeference, Model } from '../../model/types.ts';
import { gridBox } from '../../terrain/grid.ts';
import { isPlaced } from '../../terrain/place.ts';
import type { Site, Terrain, TerrainSource } from '../../terrain/types.ts';
import { projectSetGeoreference } from '../project/storey.ts';
import { S } from '../schema.ts';
import { withoutLost } from '../site-plan/backdrops.ts';
import { defineCommand, fail } from '../types.ts';
import {
  GRID,
  gridOf,
  IMAGE,
  imageOf,
  PARCELS,
  parcelsOf,
  type GridParams,
  type ImageParams,
  type ParcelParams,
} from './params.ts';
import { checkNear, siteOf, sourceIndex, withEdges, withSources } from './shared.ts';
import { edgesFrom, EDGE_FIELDS, SURVEY, surveyFrom, type SurveyParams } from './survey-params.ts';
import { BREAKLINE_COMMANDS } from './breaklines.ts';
import { checked, SURVEY_COMMANDS } from './survey.ts';

interface Around {
  readonly parcels?: readonly ParcelParams[];
  readonly image?: ImageParams | null;
}

const AROUND = { parcels: PARCELS, image: { oneOf: [IMAGE, { type: 'null' as const }] } };

/**
 * Okolí terénu: parcely sloučí s podklady situace, snímek terénu vymění a snímky situace nechá být. Parcely jsou
 * z výřezu podkladu `from`; co patří jinému podkladu nebo situaci, zůstane.
 */
function withAround(site: Site, p: Around, newId: IdGenerator, from?: TerrainSource): Site {
  const sources = site.terrain?.sources ?? [];
  const source = from ?? sources[0];
  // Bez podkladu `from` (terrain.update) nahradí parcely celý seznam, jen situaci nechá její.
  const shared = !!site.parcelsBox || (!!from && sources.length > 1);
  const box = shared && source ? gridBox(source) : undefined;
  return {
    ...site,
    ...(p.parcels && { parcels: parcelsOf(p.parcels, newId, site.parcels, box) }),
    ...(p.image !== undefined && {
      images: [...(p.image ? [imageOf(p.image, newId)] : []), ...site.images.filter((i) => i.use === 'plan')],
    }),
  };
}

/** Nový podklad z příkazu: síť výšek, nebo zaměření. */
interface Added {
  readonly grid?: GridParams;
  readonly survey?: SurveyParams;
}
function sourceFrom(p: Added, newId: IdGenerator): TerrainSource {
  if (!p.grid === !p.survey) fail('invalid', 'Zadej grid, nebo survey');
  return p.grid ? gridOf(p.grid, newId) : surveyFrom(p.survey as SurveyParams, newId);
}

const createdSources = (p: Added, newId: IdGenerator): TerrainSource[] =>
  p.grid && p.survey ? [gridOf(p.grid, newId), surveyFrom(p.survey, newId)] : [sourceFrom(p, newId)];

/** Hrany vloženého zaměření; výměna bez hran nechá dosavadní, jejich výšky se dopočítají z nových bodů. */
function addedEdges(m: Model, p: Added, source: TerrainSource, newId: IdGenerator): Model {
  if (!p.survey?.edges || source.kind !== 'points') return m;
  const old = siteOf(m).terrain.breaklines?.filter((l) => l.sourceId === source.id);
  return withEdges(m, source.id, edgesFrom(p.survey.edges, source.id, newId, old));
}

type CreateParams = Added & { georef?: Georeference; blend?: number; maxEdge?: number } & Around;

export const terrainCreate = defineCommand<CreateParams>({
  name: 'terrain.create',
  label: 'Vložit terén',
  description:
    'Vloží terén ze sítě výšek (grid, m n. m., S-JTSK), ze zaměření (survey), nebo z obojího, případně s parcelami ' +
    'a leteckým snímkem. Dům se nehne, terén se posadí pod něj podle polohy projektu; georef ji nastaví ve stejném ' +
    'kroku. Projekt má nejvýš jeden terén.',
  group: 'Terén',
  params: S.object(
    { grid: GRID, survey: SURVEY, georef: projectSetGeoreference.params, ...EDGE_FIELDS, ...AROUND },
    [],
  ),
  examples: [
    {
      grid: {
        x0: -741700,
        y0: -1044050,
        step: 50,
        cols: 2,
        rows: 2,
        elevations: [250, 251, 252, 253],
        fetched: '2026-12-23',
      },
      georef: { sjtskY: 741675, sjtskX: 1044025, rotationDeg: 0, elevationBpv: 251.5 },
    },
  ],
  run(model, p, ctx) {
    if (model.site?.terrain)
      fail('invalid', 'Terén už v projektu je. Vyměň jeho podklad nebo ho nejdřív smaž.');
    const georef = p.georef ?? model.project.georef;
    if (!isPlaced(georef)) fail('invalid', 'Projekt nemá polohu v S-JTSK – zadej georef');
    const id = ctx.newId();
    const terrain: Terrain = {
      id: ctx.newId(),
      status: 'existing',
      sources: createdSources(p, ctx.newId),
      ...(p.blend !== undefined && { blend: p.blend }),
      ...(p.maxEdge !== undefined && { maxEdge: p.maxEdge }),
    };
    for (const s of terrain.sources) checkNear(georef, s);
    // Situace mohla podklady přinést dřív než terén: zůstanou.
    const site = withAround({ ...(model.site ?? { id, parcels: [], images: [] }), terrain }, p, ctx.newId);
    const made = { ...model, project: { ...model.project, georef: { ...georef } }, site };
    const survey = terrain.sources.find((s) => s.kind === 'points');
    return {
      model: checked(survey ? addedEdges(made, p, survey, ctx.newId) : made),
      created: [terrain.id],
    };
  },
});

export const terrainUpdate = defineCommand<{ status?: Terrain['status'] } & Around>({
  name: 'terrain.update',
  label: 'Upravit terén',
  description:
    'Změní stav terénu (existing = stávající, new = nový) nebo vymění parcely a letecký snímek (image null = ' +
    'odebrat). Uvedené položky nahradí celé, ostatní zůstanou.',
  group: 'Terén',
  params: S.object({ status: S.enumOf(['existing', 'new'], 'stav'), ...AROUND }, []),
  run(model, p, ctx) {
    const site = siteOf(model);
    const next: Site = {
      ...withAround(site, p, ctx.newId),
      terrain: p.status ? { ...site.terrain, status: p.status } : site.terrain,
    };
    return { model: withoutLost({ ...model, site: next }) };
  },
});

export const terrainDelete = defineCommand<Record<string, never>>({
  name: 'terrain.delete',
  label: 'Odebrat terén',
  description:
    'Odebere z projektu terén i s okolními parcelami a leteckým snímkem. Parcely a podklady situace, přípojky a ostatní ' +
    'údaje pozemku, poloha projektu a ±0,000 zůstanou. S terénem zmizí i výškové kóty na jeho čáře v řezech a pohledech.',
  group: 'Terén',
  params: S.object({}, []),
  run(model) {
    const { terrain: _t, ...site } = siteOf(model);
    const { site: _site, ...others } = model;
    const levelDims = Object.entries(model.levelDims).filter(([, d]) => d.ref.kind !== 'ground');
    const rest = { ...others, levelDims: Object.fromEntries(levelDims) };
    // Terénu patří jen on sám, jeho letecký snímek a okolní parcely (bez výřezu situace); ostatní v `site` zůstává.
    const images = site.images.filter((i) => i.use === 'plan');
    const left: Site = { ...site, images, parcels: site.parcelsBox ? site.parcels : [] };
    const empty = Object.entries(left).every(([k, v]) => k === 'id' || (Array.isArray(v) && !v.length));
    return { model: withoutLost(empty ? rest : { ...rest, site: left }) };
  },
});

export const terrainAddSource = defineCommand<Added & Around>({
  name: 'terrain.addSource',
  label: 'Přidat podklad terénu',
  description:
    'Přidá terénu další síť výšek (grid) nebo zaměření (survey), případně s parcelami a leteckým snímkem. Kde se ' +
    'sítě kryjí, platí ta nová; uvnitř hranice zaměření platí vždy jen body geodeta.',
  group: 'Terén',
  params: S.object({ grid: GRID, survey: SURVEY, ...AROUND }, []),
  run(model, p, ctx) {
    const site = siteOf(model);
    const source = sourceFrom(p, ctx.newId);
    checkNear(model.project.georef, source);
    const m = addedEdges(withSources(model, site, [...site.terrain.sources, source]), p, source, ctx.newId);
    return {
      model: withoutLost(checked({ ...m, site: withAround(siteOf(m), p, ctx.newId, source) })),
      created: [source.id],
    };
  },
});

export const terrainReplaceSource = defineCommand<{ sourceId: Id } & Added & Around>({
  name: 'terrain.replaceSource',
  label: 'Vyměnit podklad terénu',
  description:
    'Vymění podklad (Načíst znovu, přesnější data): síť za síť, zaměření za zaměření; pořadí zůstane. Uvedené parcely ' +
    'a snímek nahradí dosavadní, neuvedené zůstanou.',
  group: 'Terén',
  params: S.object({ sourceId: S.id, grid: GRID, survey: SURVEY, ...AROUND }, ['sourceId']),
  run(model, p, ctx) {
    const site = siteOf(model);
    const at = sourceIndex(site.terrain, p.sourceId);
    const source = { ...sourceFrom(p, ctx.newId), id: p.sourceId };
    if (site.terrain.sources[at]?.kind !== source.kind)
      fail('invalid', 'Podklad je jiného druhu, přidej nový');
    checkNear(model.project.georef, source);
    const sources = site.terrain.sources.map((x, i) => (i === at ? source : x));
    const m = addedEdges(withSources(model, site, sources), p, source, ctx.newId);
    return { model: withoutLost(checked({ ...m, site: withAround(siteOf(m), p, ctx.newId, source) })) };
  },
});

export const terrainRemoveSource = defineCommand<{ sourceId: Id }>({
  name: 'terrain.removeSource',
  label: 'Odebrat podklad terénu',
  description:
    'Odebere terénu jeden podklad. Poslední podklad odebrat nejde, smaž celý terén (terrain.delete).',
  group: 'Terén',
  params: S.object({ sourceId: S.id }, ['sourceId']),
  run(model, p) {
    const site = siteOf(model);
    sourceIndex(site.terrain, p.sourceId);
    const sources = site.terrain.sources.filter((s) => s.id !== p.sourceId);
    if (!sources.length) fail('invalid', 'Terén má jen tento podklad. Smaž celý terén.');
    // Vlastní hranice a hrany patří zaměření: bez něj by hranice ořízla to příští.
    const { surveyBoundary: _b, breaklines: _l, ...terrain } = site.terrain;
    const left = sources.some((s) => s.kind === 'points') ? site.terrain : terrain;
    return { model: withEdges(withSources(model, { ...site, terrain: left }, sources), p.sourceId, null) };
  },
});

export const TERRAIN_COMMANDS = [
  terrainCreate,
  terrainUpdate,
  terrainDelete,
  terrainAddSource,
  terrainReplaceSource,
  terrainRemoveSource,
  ...SURVEY_COMMANDS,
  ...BREAKLINE_COMMANDS,
] as const;
