// Podklady projektu (navrh-situace kap. 7, S1): parcely a letecké snímky. Stahování není příkaz – data přinese okno
// Přidat podklady nebo nástroj AI a projekt se mění až tady.
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { imageOfBackdrop, pixelOf, viewBackdrops } from '../../site-plan/backdrops.ts';
import { defaultLook, imageRank } from '../../site-plan/presets.ts';
import { suggestedNeighbours } from '../../site-plan/neighbours.ts';
import type { CadastreArea, JtskBox, Parcel, ParcelRole, Site, SiteImage } from '../../terrain/types.ts';
import { S } from '../schema.ts';
import {
  BOX,
  IMAGE,
  imageOf,
  PARCEL_ROLE,
  PARCELS,
  parcelsOf,
  type ImageParams,
  type ParcelParams,
} from '../terrain/params.ts';
import { AREAS } from './areas.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, siteViewOf, withPlan } from './view.ts';

export const siteOf = (m: Model, newId: IdGenerator): Site =>
  m.site ?? { id: newId(), parcels: [], images: [] };

const hull = (a: JtskBox | undefined, b: JtskBox): JtskBox =>
  a
    ? { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }
    : b; // prettier-ignore

const apart = (a: JtskBox, b: JtskBox) => a.x0 > b.x1 || b.x0 > a.x1 || a.y0 > b.y1 || b.y0 > a.y1;

/** Obálka obrysů parcel. */
function rangeOf(parcels: readonly Parcel[]): JtskBox | undefined {
  let box: JtskBox | undefined;
  for (const p of parcels)
    for (const [e, n] of p.rings[0] ?? []) box = hull(box, { x0: e, y0: n, x1: e, y1: n });
  return box;
}

/** Posunutá čísla parcel, které v projektu už nejsou, zmizí s nimi. */
export function withoutLost(m: Model): Model {
  const ids = new Set(m.site?.parcels.map((p) => p.id));
  const views = Object.values(m.views).filter(
    (v) => v.sitePlan && Object.keys(v.sitePlan.numbers).some((id) => !ids.has(id)),
  );
  return views.reduce((acc, v) => {
    const numbers = Object.entries(v.sitePlan?.numbers ?? {}).filter(([id]) => ids.has(id));
    return withPlan(acc, v, { numbers: Object.fromEntries(numbers) });
  }, m);
}

export const siteSetParcels = defineCommand<{
  parcels: readonly ParcelParams[];
  box?: JtskBox;
  areas?: readonly CadastreArea[];
}>({
  name: 'site.setParcels',
  label: 'Parcely',
  description:
    'Uloží parcely projektu. box = výřez, ze kterého jsou (m S-JTSK): parcely mimo něj zůstanou; bez box nahradí všechny. ' +
    'Parcela se stejným číslem a územím si nechá id, označení i posunuté číslo. Prázdný seznam bez box parcely odebere.',
  group: GROUP,
  params: S.object({ parcels: PARCELS, box: BOX, areas: AREAS }, ['parcels']),
  examples: [
    {
      parcels: [
        {
          number: '2281/99',
          cadastre: 727164,
          areaM2: 900,
          fetched: '2026-12-23',
          rings: [[[-741700, -1044050], [-741670, -1044050], [-741670, -1044020], [-741700, -1044020]]],
        },
      ],
    },
  ], // prettier-ignore
  run(model, p, ctx) {
    const site = siteOf(model, ctx.newId);
    const parcels = parcelsOf(p.parcels, ctx.newId, site.parcels, p.box);
    const { parcelsBox: old, ...rest } = site;
    const parcelsBox = p.box
      ? // Vzdálený výřez se neslučuje: mezeru mezi nimi nikdo nestáhl a kontrola by ji hlásila jako nové parcely.
        hull(old && !apart(old, p.box) ? old : undefined, p.box)
      : rangeOf(parcels);
    const areas = p.areas && { areas: p.areas };
    const next: Site = { ...rest, parcels, ...(parcels.length && parcelsBox && { parcelsBox }), ...areas };
    const known = new Set(site.parcels.map((x) => x.id));
    const created = parcels.filter((x) => !known.has(x.id)).map((x) => x.id);
    return { model: withoutLost({ ...model, site: next }), created };
  },
});

export const siteSetParcelRole = defineCommand<{ parcelIds: readonly Id[]; role: ParcelRole | null }>({
  name: 'site.setParcelRole',
  label: 'Označit pozemek',
  description:
    'Označí parcely jako řešený, dotčený nebo sousední pozemek; null označení zruší. K řešenému program najde pozemky se ' +
    'společnou hranicí a jen je nabídne (site.parcels › suggested), označí je až další volání.',
  group: GROUP,
  params: S.object(
    { parcelIds: { type: 'array', minItems: 1, maxItems: 3000, items: S.id }, role: { oneOf: [PARCEL_ROLE, { type: 'null' }] } },
    ['parcelIds', 'role'],
  ), // prettier-ignore
  examples: [{ parcelIds: ['PARCEL_ID'], role: 'subject' }],
  run(model, p) {
    const site = model.site ?? fail('not-found', 'V projektu nejsou parcely');
    const ids = new Set(p.parcelIds);
    if (p.parcelIds.some((id) => !site.parcels.some((x) => x.id === id)))
      fail('not-found', 'Parcela neexistuje');
    const parcels = site.parcels.map((x) => {
      if (!ids.has(x.id)) return x;
      const { role: _old, ...rest } = x;
      return p.role ? { ...rest, role: p.role } : rest;
    });
    const next: Site = { ...site, parcels };
    const near = p.role === 'subject' ? suggestedNeighbours(next) : [];
    const names = near.map((id) => parcels.find((x) => x.id === id)?.number ?? '').sort();
    return {
      model: { ...model, site: next },
      ...(near.length && {
        notes: [`Společnou hranici mají: ${names.join(', ')}. Označit je jako sousední?`],
      }),
      output: { suggested: near },
    };
  },
});

/** Zabírá nový výřez aspoň polovinu starého? Malý výřez uvnitř velkého velký nenahradí, přišel by o zbytek území. */
const covers = (fresh: JtskBox, old: JtskBox): boolean => {
  const w = Math.min(fresh.x1, old.x1) - Math.max(fresh.x0, old.x0);
  const h = Math.min(fresh.y1, old.y1) - Math.max(fresh.y0, old.y0);
  return w > 0 && h > 0 && w * h * 2 >= (old.x1 - old.x0) * (old.y1 - old.y0);
};

const isClear = (i: SiteImage) => i.kind === 'network' || i.kind === 'survey';
const sameMap = (a: SiteImage, b: SiteImage) => a.kind === b.kind && a.layer === b.layer;

/** Zapne v pohledu podklad, který v něm už své místo má. */
function shown(m: Model, viewId: Id, id: Id): Model {
  const v = siteViewOf(m, viewId);
  const backdrops = viewBackdrops(m, v).map((b) => (b.id === id ? { ...b, visible: true } : b));
  return withPlan(m, v, { backdrops });
}

export const siteAddBackdrop = defineCommand<{
  image: ImageParams;
  areas?: readonly CadastreArea[];
  viewId?: Id;
}>({
  name: 'site.addBackdrop',
  label: 'Přidat obrázek podkladu',
  description:
    'Přidá do projektu letecký snímek, topografickou mapu (image.kind map), obrázek katastrální mapy (cadastre), polohopis ' +
    '(survey) nebo inženýrskou síť (network a layer) jako podklad situace. Polohopis a stejný druh sítě nahradí starší, ' +
    'kterému zakryje aspoň polovinu plochy. Sítě jsou jen orientační, nenahrazují vyjádření správců. viewId = pohled Situace, ve kterém se hned zapne (pod parcelami, ' +
    'nad hrubšími snímky); v ostatních je v seznamu vypnutý. Na terén ve 3D se nepokládá.',
  group: GROUP,
  params: S.object({ image: IMAGE, areas: AREAS, viewId: S.id }, ['image']),
  run(model, p, ctx) {
    const site = siteOf(model, ctx.newId);
    const fresh = { ...imageOf(p.image, ctx.newId), use: 'plan' as const };
    // Průhledné obrázky přes sebe by síť ukázaly dvakrát: starší ze stejného místa vypadne, jeho místo v pohledech zůstane.
    const old = site.images.filter((i) => isClear(i) && sameMap(i, fresh) && covers(fresh.box, i.box));
    const image = { ...fresh, id: old[0]?.id ?? fresh.id };
    const images = [...site.images.filter((i) => !old.includes(i)), image];
    const next: Model = { ...model, site: { ...site, images, ...(p.areas && { areas: p.areas }) } };
    if (old[0]) return { model: p.viewId ? shown(next, p.viewId, image.id) : next, created: [image.id] };
    if (!p.viewId) return { model: next, created: [image.id] };
    const v = siteViewOf(next, p.viewId);
    const list = viewBackdrops(next, v).filter((b) => b.id !== image.id);
    // Snímek nad topografickou mapu; stejný druh ostřejší nebo novější nad hrubší, jinak by nebyl vidět. Pod čárami zůstane.
    const over = list.findIndex((b) => {
      const other = imageOfBackdrop(next, b.id);
      const below = other ? imageRank(other) - imageRank(image) : -1;
      return !!other && (below > 0 || (below === 0 && pixelOf(other) >= pixelOf(image)));
    });
    const strength = isClear(image) ? defaultLook(v.sitePlan?.preset, image.id, image).strength : 100;
    const own = { id: image.id, visible: true, strength };
    const backdrops = over < 0 ? [...list, own] : [...list.slice(0, over), own, ...list.slice(over)];
    return { model: withPlan(next, v, { backdrops }), created: [image.id] };
  },
});

export const siteReplaceBackdrop = defineCommand<{ backdropId: Id; image: ImageParams }>({
  name: 'site.replaceBackdrop',
  label: 'Vyměnit obrázek podkladu',
  description: 'Vymění obsah snímku nebo mapy za novější; zapnutí, síla a pořadí v pohledech zůstanou.',
  group: GROUP,
  params: S.object({ backdropId: S.id, image: IMAGE }, ['backdropId', 'image']),
  run(model, p, ctx) {
    const site = model.site;
    const old = site?.images.find((i) => i.id === p.backdropId);
    if (!site || !old) return fail('not-found', 'Podklad v projektu není');
    // Druh obrázku zůstává, i když ho volající neuvede.
    const own = { ...(old.kind && { kind: old.kind }), ...(old.layer && { layer: old.layer }) };
    const image = { ...old, ...imageOf({ ...own, ...p.image }, ctx.newId), id: old.id };
    return {
      model: { ...model, site: { ...site, images: site.images.map((i) => (i === old ? image : i)) } },
    };
  },
});

export const siteRemoveBackdrop = defineCommand<{ backdropId: string }>({
  name: 'site.removeBackdrop',
  label: 'Odebrat podklad',
  description:
    'Odebere podklad z projektu (ze všech pohledů): id obrázku, parcels = parcely i s označením a posunutými čísly, ' +
    'cadastre = katastrální mapa, names = názvy ulic a adresy. ' +
    'Skrýt podklad jen v jednom pohledu umí situace.setBackdrops.',
  group: GROUP,
  params: S.object(
    { backdropId: { type: 'string', description: 'id obrázku, parcels, cadastre nebo names' } },
    ['backdropId'],
  ),
  run(model, p, ctx) {
    if (p.backdropId === 'parcels') return siteSetParcels.run(model, { parcels: [] }, ctx);
    const site = model.site;
    if (p.backdropId === 'cadastre' || p.backdropId === 'names') {
      if (!site?.[p.backdropId]) fail('not-found', 'Podklad v projektu není');
      const { [p.backdropId]: _gone, ...rest } = site as Site;
      return { model: { ...model, site: rest } };
    }
    if (!site?.images.some((i) => i.id === p.backdropId)) fail('not-found', 'Podklad v projektu není');
    const images = (site as Site).images.filter((i) => i.id !== p.backdropId);
    return { model: { ...model, site: { ...(site as Site), images } } };
  },
});
