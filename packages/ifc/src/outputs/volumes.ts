// Kontrola výstupů (revize 2026-12-29): objem prvku ve výkazu × objem jeho tělesa v IFC (přečteného knihovnou web-ifc,
// která otvory odečítá sama) × objem 3D těles. Tři cesty k jednomu číslu; rozdíl = nález.
import {
  allBeams,
  allSlabs,
  allWalls,
  computeSchedule,
  isExcluded,
  openingsOf,
  openingVoid3d,
  slabOpeningsOf,
  SCHEDULE_SOURCE_DEFS,
  wallQuantities,
  withoutExcludedParts,
  type Element,
  type Model,
  type ScheduleDef,
  type ScheduleSource,
} from '@bim-light/core';
import { beamSolids3d, slabSolids, wallSolids } from '@bim-light/core/solids-3d';
import { exportIfc } from '../export.ts';
import { modelGlobalId } from '../guid.ts';
import type { ifcReader } from '../testing.ts';
import { solidsVolume } from './solid-volume.ts';

export type Reader = Awaited<ReturnType<typeof ifcReader>>;

export interface VolumeProblem {
  readonly kind: string;
  readonly id: string;
  /** Výkaz, IFC a 3D (m³). */
  readonly schedule: number;
  readonly ifc: number;
  readonly solids: number;
}

/** Definice výkazu bez filtru, jen hlavní varianta (varianty v IFC nejsou). */
export const wholeSchedule = (source: ScheduleSource): ScheduleDef => ({
  id: 'kontrola',
  name: 'Kontrola',
  source,
  fields: SCHEDULE_SOURCE_DEFS[source].fields.map((f) => f.key),
  groupBy: [],
  itemize: true,
  sortBy: null,
  filter: { storeyIds: [], statuses: [], variants: 'main', onlyUsed: true },
  minOpeningArea: 0,
});

/** Model se stavebními otvory: zateplení a omítka zalomené do ostění do objemu stěny nepatří (osteni-o1). */
export function bareOpenings(m: Model): Model {
  const none = {
    insulationOverlap: 0,
    insulationReveal: 0,
    insulationOverlapTop: 0,
    insulationRevealTop: 0,
    revealWrap: { exterior: 'none', interior: 'none' },
  };
  const each = <T extends object>(r: Readonly<Record<string, T>>, fn: (x: T) => object) =>
    Object.fromEntries(Object.entries(r).map(([k, x]) => [k, { ...x, ...fn(x) }]));
  const bands = (t: Model['wallTypes'][string]) => ({
    bands: t.bands.map((b) => ({ ...b, layers: b.layers.map((l) => ({ ...l, reveal: 'stop' })) })),
  });
  return {
    ...m,
    windowTypes: each(m.windowTypes, () => none),
    wallTypes: each(m.wallTypes, bands),
    openings: each(m.openings, (o) => (o.fill ? { fill: { ...o.fill, ...none } } : {})),
  } as unknown as Model;
}

const near = (a: number, b: number, share: number) =>
  Math.abs(a - b) <= Math.max(0.0015, share * Math.max(Math.abs(a), Math.abs(b)));

/** Prvky, u kterých se výkaz liší od IFC nebo 3D víc než o zaokrouhlení (0,2 %, ozub v ostění 1 %). */
export function volumeProblems(given: Model, read: Reader): VolumeProblem[] {
  const m = withoutExcludedParts(given);
  const text = exportIfc(given);
  const ifc = read(text);
  const ids = new Map(
    [...text.matchAll(/^#(\d+)=IFC\w+\('([0-9A-Za-z_$]{22})',/gm)].map((x) => [x[2], Number(x[1])]),
  );
  const out: VolumeProblem[] = [];
  const add = (kind: string, id: string, schedule: number, solids: number, share = 0.002, body3d = true) => {
    const line = ids.get(modelGlobalId(id));
    const own = line === undefined ? NaN : ifc.body(line).volume / 1e9;
    if (near(schedule, own, share) && (!body3d || near(schedule, solids, share))) return;
    out.push({ kind, id, schedule, ifc: own, solids });
  };
  const main = <T extends Element>(xs: readonly T[]) =>
    xs.filter((x) => x.variant.kind === 'main' && !isExcluded(m, x.id));
  const rows = (s: ScheduleSource) => SCHEDULE_SOURCE_DEFS[s].rows(m, wholeSchedule(s));
  const bare = bareOpenings(m);
  for (const w of main(allWalls(m))) {
    const shaped = openingsOf(m, w.id).some((o) => openingVoid3d(m, o, w));
    // Bok vikýře ve 3D zabírá pás nad sebou (nález v revizi, oblast wall-roof): jen výkaz × IFC.
    add('stěna', w.id, wallQuantities(m, w, 0).volume, solidsVolume(wallSolids(bare, w)) / 1e9, shaped ? 0.01 : 0.002, !w.roofBase); // prettier-ignore
  }
  const slabs = rows('slabs');
  main(allSlabs(m)).forEach((s, i) => {
    // Skladba podlahy: výkaz bere obrys místnosti i se dveřmi, 3D a IFC ji v tloušťce stěny uříznou.
    if (s.slabFunction === 'floor') return;
    const holes = slabOpeningsOf(m, s.id).flatMap((o) => (o.outline.length > 2 ? [o.outline] : []));
    add('deska', s.id, Number(slabs[i]?.volume), solidsVolume(slabSolids(m, s, holes)) / 1e9);
  });
  const beams = rows('beams');
  main(allBeams(m)).forEach((b, i) =>
    add('trám', b.id, Number(beams[i]?.volume), solidsVolume(beamSolids3d(m, b)) / 1e9),
  );
  ifc.close();
  return out;
}

/** Tabulka celého zdroje (bez seskupení) pro porovnání součtů. */
export const wholeTable = (m: Model, source: ScheduleSource) => computeSchedule(m, wholeSchedule(source));
