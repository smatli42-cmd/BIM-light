// Dotazy situace (navrh-situace kap. 7, S1): parcely s označením a zdroje podkladů.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { backdropName, viewBackdrops } from '../site-plan/backdrops.ts';
import { siteLegend } from '../site-plan/legend.ts';
import { siteCredit } from '../site-plan/credit.ts';
import { networkWarning } from '../site-plan/networks.ts';
import { siteNumbers } from '../site-plan/draw.ts';
import { siteCenter } from '../site-plan/house.ts';
import { landKindName, landUseName } from '../site-plan/land.ts';
import { RELATION_NAMES, plotRows } from '../site-plan/relation.ts';
import { setbacks } from '../site-plan/setbacks.ts';
import { suggestedNeighbours } from '../site-plan/neighbours.ts';
import { round2 } from '../terrain/grid.ts';
import { toLocal } from '../terrain/place.ts';
import type { View } from '../view/types.ts';
import { siteUtilities } from './site-utilities.ts';
import { siteLimits } from './site-limits.ts';
import { defineQuery } from './types.ts';

export const siteParcels = defineQuery<Record<string, never>, unknown>({
  name: 'site.parcels',
  label: 'Parcely',
  description:
    'Parcely u stavby: id, číslo (stavební se „st.“), katastrální území, výměra m², druh pozemku a využití, označení role ' +
    '(subject = řešený, affected = dotčený, neighbour = sousední), suggested = má společnou hranici s řešeným a zatím není ' +
    'označená, effect = čím je pozemek dotčený, owner = vlastník zapsaný uživatelem (null = nevyplněný; nedohledávej ho), obrysy v souřadnicích stavby (mm).',
  group: 'Situace',
  params: S.object({}, []),
  run(m) {
    const near = new Set(suggestedNeighbours(m.site));
    const effects = new Map(plotRows(m).map((r) => [r.parcel.id, r.effect]));
    return (m.site?.parcels ?? []).map((p) => ({
      id: p.id,
      number: p.number,
      cadastre: p.cadastre,
      areaM2: p.areaM2,
      landKind: landKindName(p.landKind),
      landUse: landUseName(p.landUse),
      role: p.role ?? null,
      suggested: near.has(p.id),
      effect: effects.get(p.id) || null,
      owner: p.owner ?? null,
      rings: p.rings.map((r) =>
        r.map((q) => {
          const v = toLocal(m.project.georef, q);
          return { x: Math.round(v.x), y: Math.round(v.y) };
        }),
      ),
    }));
  },
});

/** Situace: co pohled ukazuje a co se do něj nevešlo. */
function planOut(m: Model, v: View) {
  const { shown, dropped } = siteNumbers(m, v);
  const numbers = new Map(m.site?.parcels.map((p) => [p.id, p.number]));
  return {
    id: v.id,
    name: v.name,
    scale: v.scale,
    preset: v.sitePlan?.preset ?? null,
    up: v.sitePlan?.up ?? 'north',
    backdrops: viewBackdrops(m, v).map((b) => ({ ...b, name: backdropName(m, b.id) })),
    movedNumbers: shown.filter((n) => n.moved).map((n) => n.parcel.id),
    droppedNumbers: dropped.map((id) => numbers.get(id)),
    legend: siteLegend(m, v).map((r) => r.label),
    credit: siteCredit(m, v),
    warning: networkWarning(m, v),
  };
}

export const siteSources = defineQuery<{ viewId?: Id }, unknown>({
  name: 'site.sources',
  label: 'Podklady situace',
  description:
    'Střed stavby v S-JTSK (center; null = projekt nemá polohu), podklady projektu: parcely (počet, den stažení) a obrázky (id, druh photo / map / cadastre / survey = polohopis / network = síť a její layer, původ, den stažení, rozsah v m S-JTSK, ' +
    'velikost v kB), katastrální mapa, názvy ulic a adresy, katastrální území (digital false = mapa je jen jako obrázek) ' +
    'a pohledy Situace (předvolba výkresu, podklady shora dolů, síla, posunutá a vynechaná čísla, legenda, uvedení zdroje, warning = upozornění na orientační sítě). viewId = jen ' +
    'jeden pohled.',
  group: 'Situace',
  params: S.object({ viewId: S.id }, []),
  run(m, { viewId }) {
    const site = m.site;
    const views = Object.values(m.views).filter((v) => v.kind === 'site' && (!viewId || v.id === viewId));
    if (viewId && !views.length) fail('not-found', `Situace ${viewId} neexistuje`);
    const days = (site?.parcels ?? []).flatMap((p) => p.fetched ?? []).sort();
    return {
      center: siteCenter(m),
      parcels: { count: site?.parcels.length ?? 0, fetched: days[0] ?? null, box: site?.parcelsBox ?? null },
      images: (site?.images ?? []).map((i) => ({
        id: i.id,
        kind: i.kind ?? 'photo',
        ...(i.layer && { layer: i.layer }),
        origin: i.origin,
        fetched: i.fetched,
        box: i.box,
        width: round2(i.box.x1 - i.box.x0),
        depth: round2(i.box.y1 - i.box.y0),
        kB: Math.round(i.data.length / 1024),
        onTerrain: i.use !== 'plan',
      })),
      areas: site?.areas ?? [],
      cadastre: site?.cadastre
        ? {
            fetched: site.cadastre.fetched,
            dated: site.cadastre.dated ?? null,
            box: site.cadastre.box,
            marks: site.cadastre.marks.length,
            buildings: site.cadastre.buildings.length,
          }
        : null,
      names: site?.names
        ? {
            fetched: site.names.fetched,
            box: site.names.box,
            streets: [...new Set(site.names.streets.map((s) => s.name))],
            addresses: site.names.addresses.length,
          }
        : null,
      views: views.map((v) => planOut(m, v)),
    };
  },
});

export const siteSetbacks = defineQuery<Record<string, never>, unknown>({
  name: 'site.setbacks',
  label: 'Odstupy stavby od hranic',
  description:
    'Kolmé vzdálenosti stavby od hranic řešených pozemků v m (jako kóty v situaci), parcela za hranicí a crosses = stavba ' +
    'přesahuje hranici. Počítá se z modelu, po posunu stavby se změní. Potřebuje označený řešený pozemek (site.setParcelRole).',
  group: 'Situace',
  params: S.object({}, []),
  run(m) {
    const { list, crosses } = setbacks(m);
    return {
      crosses,
      setbacks: list.map((s) => ({
        distance: round2(s.distance / 1000),
        beyond: s.beyond?.number ?? null,
      })),
      plots: plotRows(m).map((r) => ({
        number: r.parcel.number,
        relation: RELATION_NAMES[r.relation],
        effect: r.effect || null,
      })),
    };
  },
});

export const SITE_PLAN_QUERIES = [siteParcels, siteSources, siteSetbacks, siteUtilities, siteLimits] as const;
