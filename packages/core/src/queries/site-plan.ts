// Dotazy situace (navrh-situace kap. 7, S1): parcely s označením a zdroje podkladů.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { backdropName, viewBackdrops } from '../site-plan/backdrops.ts';
import { siteCredit } from '../site-plan/credit.ts';
import { siteNumbers } from '../site-plan/draw.ts';
import { siteCenter } from '../site-plan/house.ts';
import { landKindName, landUseName } from '../site-plan/land.ts';
import { suggestedNeighbours } from '../site-plan/neighbours.ts';
import { round2 } from '../terrain/grid.ts';
import { toLocal } from '../terrain/place.ts';
import type { View } from '../view/types.ts';
import { defineQuery } from './types.ts';

export const siteParcels = defineQuery<Record<string, never>, unknown>({
  name: 'site.parcels',
  label: 'Parcely',
  description:
    'Parcely u stavby: id, číslo (stavební se „st.“), katastrální území, výměra m², druh pozemku a využití, označení role ' +
    '(subject = řešený, affected = dotčený, neighbour = sousední), suggested = má společnou hranici s řešeným a zatím není ' +
    'označená, obrysy v souřadnicích stavby (mm).',
  group: 'Situace',
  params: S.object({}, []),
  run(m) {
    const near = new Set(suggestedNeighbours(m.site));
    return (m.site?.parcels ?? []).map((p) => ({
      id: p.id,
      number: p.number,
      cadastre: p.cadastre,
      areaM2: p.areaM2,
      landKind: landKindName(p.landKind),
      landUse: landUseName(p.landUse),
      role: p.role ?? null,
      suggested: near.has(p.id),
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
    backdrops: viewBackdrops(m, v).map((b) => ({ ...b, name: backdropName(b.id) })),
    movedNumbers: shown.filter((n) => n.moved).map((n) => n.parcel.id),
    droppedNumbers: dropped.map((id) => numbers.get(id)),
    credit: siteCredit(m, v),
  };
}

export const siteSources = defineQuery<{ viewId?: Id }, unknown>({
  name: 'site.sources',
  label: 'Podklady situace',
  description:
    'Střed stavby v S-JTSK (center; null = projekt nemá polohu), podklady projektu: parcely (počet, den stažení) a letecké snímky (id, původ, den stažení, rozsah v m S-JTSK, ' +
    'velikost v kB) a pohledy Situace (podklady shora dolů, síla, posunutá a vynechaná čísla, uvedení zdroje). viewId = jen ' +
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
        origin: i.origin,
        fetched: i.fetched,
        box: i.box,
        width: round2(i.box.x1 - i.box.x0),
        depth: round2(i.box.y1 - i.box.y0),
        kB: Math.round(i.data.length / 1024),
        onTerrain: i.use !== 'plan',
      })),
      views: views.map((v) => planOut(m, v)),
    };
  },
});

export const SITE_PLAN_QUERIES = [siteParcels, siteSources] as const;
