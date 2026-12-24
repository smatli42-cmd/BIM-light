// Příkazy terénu etapy T1a (navrh-teren kap. 7): vložit, upravit, smazat a měnit zdroje. Stahování není příkaz –
// data přinese průvodce nebo AI a projekt se mění až tady, jedním krokem Zpět.
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Georeference, Model } from '../../model/types.ts';
import { gridBox } from '../../terrain/grid.ts';
import { isPlaced } from '../../terrain/place.ts';
import type { GridSource, Site, Terrain } from '../../terrain/types.ts';
import { projectSetGeoreference } from '../project/storey.ts';
import { S } from '../schema.ts';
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

/** Nejdál od stavby (m) smí terén začínat: dál už ve 3D není co ukázat a poloha je nejspíš překlep. */
const MAX_DISTANCE = 2000;

interface Around {
  readonly parcels?: readonly ParcelParams[];
  readonly image?: ImageParams | null;
}

const AROUND = { parcels: PARCELS, image: { oneOf: [IMAGE, { type: 'null' as const }] } };

/**
 * Okolí terénu: parcely sloučí s podklady situace, snímek terénu vymění a snímky situace nechá být. Parcely jsou
 * z výřezu podkladu `from`; co patří jinému podkladu nebo situaci, zůstane.
 */
function withAround(site: Site, p: Around, newId: IdGenerator, from?: GridSource): Site {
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

const siteOf = (m: Model): Site & { readonly terrain: Terrain } =>
  m.site?.terrain ? { ...m.site, terrain: m.site.terrain } : fail('not-found', 'V projektu není terén');

function checkNear(g: Georeference, source: GridSource) {
  const b = gridBox(source);
  const away = (v: number, lo: number, hi: number) => Math.max(lo - v, 0, v - hi);
  const d = Math.hypot(away(-g.sjtskY, b.x0, b.x1), away(-g.sjtskX, b.y0, b.y1));
  if (d > MAX_DISTANCE)
    fail('invalid', `Terén je ${Math.round(d / 100) / 10} km od stavby. Zkontroluj polohu projektu.`);
}

const withSources = (m: Model, site: Site & { terrain: Terrain }, sources: readonly GridSource[]): Model => ({
  ...m,
  site: { ...site, terrain: { ...site.terrain, sources } },
});

export const terrainCreate = defineCommand<{ grid: GridParams; georef?: Georeference } & Around>({
  name: 'terrain.create',
  label: 'Vložit terén',
  description:
    'Vloží terén ze sítě výšek (m n. m., S-JTSK), případně s parcelami a leteckým snímkem. Dům se nehne, ' +
    'terén se posadí pod něj podle polohy projektu; georef ji nastaví ve stejném kroku. Projekt má nejvýš jeden terén.',
  group: 'Terén',
  params: S.object({ grid: GRID, georef: projectSetGeoreference.params, ...AROUND }, ['grid']),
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
    const terrain: Terrain = { id: ctx.newId(), status: 'existing', sources: [gridOf(p.grid, ctx.newId)] };
    checkNear(georef, terrain.sources[0] as GridSource);
    // Situace mohla podklady přinést dřív než terén: zůstanou.
    const site = withAround({ ...(model.site ?? { id, parcels: [], images: [] }), terrain }, p, ctx.newId);
    return {
      model: { ...model, project: { ...model.project, georef: { ...georef } }, site },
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
    return { model: { ...model, site: next } };
  },
});

export const terrainDelete = defineCommand<Record<string, never>>({
  name: 'terrain.delete',
  label: 'Odebrat terén',
  description:
    'Odebere z projektu terén i s parcelami a leteckým snímkem. Podklady situace, poloha projektu a ±0,000 zůstanou. ' +
    'S terénem zmizí i výškové kóty na jeho čáře v řezech a pohledech.',
  group: 'Terén',
  params: S.object({}, []),
  run(model) {
    const { terrain: _t, ...site } = siteOf(model);
    const { site: _site, ...others } = model;
    const levelDims = Object.entries(model.levelDims).filter(([, d]) => d.ref.kind !== 'ground');
    const rest = { ...others, levelDims: Object.fromEntries(levelDims) };
    // Podklady situace terénu nepatří a zůstávají.
    const images = site.images.filter((i) => i.use === 'plan');
    if (!site.parcelsBox && !images.length) return { model: rest };
    return { model: { ...rest, site: { ...site, images, parcels: site.parcelsBox ? site.parcels : [] } } };
  },
});

export const terrainAddSource = defineCommand<{ grid: GridParams }>({
  name: 'terrain.addSource',
  label: 'Přidat podklad terénu',
  description: 'Přidá terénu další síť výšek. Kde se kryje s dřívějšími podklady, platí ta nová.',
  group: 'Terén',
  params: S.object({ grid: GRID }, ['grid']),
  run(model, p, ctx) {
    const site = siteOf(model);
    const source = gridOf(p.grid, ctx.newId);
    checkNear(model.project.georef, source);
    return { model: withSources(model, site, [...site.terrain.sources, source]), created: [source.id] };
  },
});

const sourceIndex = (t: Terrain, id: Id) => {
  const i = t.sources.findIndex((s) => s.id === id);
  return i < 0 ? fail('not-found', 'Podklad terénu neexistuje') : i;
};

export const terrainReplaceSource = defineCommand<{ sourceId: Id; grid: GridParams } & Around>({
  name: 'terrain.replaceSource',
  label: 'Vyměnit podklad terénu',
  description:
    'Vymění síť výšek podkladu (Načíst znovu, přesnější data); pořadí podkladů zůstane. Uvedené parcely ' +
    'a snímek nahradí dosavadní, neuvedené zůstanou.',
  group: 'Terén',
  params: S.object({ sourceId: S.id, grid: GRID, ...AROUND }, ['sourceId', 'grid']),
  run(model, p, ctx) {
    const site = siteOf(model);
    const at = sourceIndex(site.terrain, p.sourceId);
    const source = { ...gridOf(p.grid, ctx.newId), id: p.sourceId };
    checkNear(model.project.georef, source);
    const m = withSources(
      model,
      site,
      site.terrain.sources.map((x, i) => (i === at ? source : x)),
    );
    return { model: { ...m, site: withAround(siteOf(m), p, ctx.newId, source) } };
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
    return { model: withSources(model, site, sources) };
  },
});

export const TERRAIN_COMMANDS = [
  terrainCreate,
  terrainUpdate,
  terrainDelete,
  terrainAddSource,
  terrainReplaceSource,
  terrainRemoveSource,
] as const;
