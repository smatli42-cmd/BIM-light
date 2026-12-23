// Data průvodce Vložit terén: stažení oblasti po částech, snímek do projektu a parametry příkazu (wizard.ts).
import {
  CuzkError,
  dmrGrid,
  fetchHeights,
  fetchParcels,
  fetchPhoto,
  gridBox,
  gridHeightAt,
  jtskToLocal,
  toJtsk,
  touches,
  type Georeference,
  type GridSource,
  type HouseShape,
  type JtskBox,
  type JtskPoint,
  type Parcel,
  type Platform,
} from '@bim-light/core';

export const SIZES = [100, 200, 300] as const;
export type AreaSize = (typeof SIZES)[number];
/** Strana stažené oblasti (m): rámeček se v ní posouvá a zvětšuje bez dalšího dotazu. */
export const AREA = 500;
/** Body strany leteckého snímku: přehled oblasti a snímek do projektu podle velikosti rámečku. */
const PX = { area: 1200, 100: 700, 200: 1200, 300: 1500 } as const;

export type Net = Pick<Platform, 'download'>;
export type JobKey = 'heights' | 'parcels' | 'photo';
export interface Job {
  readonly key: JobKey;
  readonly state: 'run' | 'ok' | 'fail';
  readonly text: string;
}
export type NewParcel = Omit<Parcel, 'id'>;
export interface Photo {
  readonly box: JtskBox;
  readonly data: string;
}
export interface Want {
  readonly parcels: boolean;
  readonly photo: boolean;
}

/** Stažená oblast; co selhalo, chybí. */
export interface Area {
  readonly center: JtskPoint;
  heights?: GridSource;
  parcels?: readonly NewParcel[];
  photo?: Photo;
}

/** Data připravená do projektu. */
export interface Ready {
  readonly grid: GridSource;
  readonly parcels: readonly NewParcel[];
  readonly photo: Photo | null;
}

export const boxAround = ([e, n]: JtskPoint, size: number): JtskBox => ({
  x0: e - size / 2,
  y0: n - size / 2,
  x1: e + size / 2,
  y1: n + size / 2,
});

/** Rámeček zarovnaný na body služby: 200 m má vždy 101 × 101 výšek. */
export const frameBox = (center: JtskPoint, size: number): JtskBox => {
  const g = dmrGrid(center, size);
  return { x0: g.x0, y0: g.y0, x1: g.x0 + (g.cols - 1) * g.step, y1: g.y0 + (g.rows - 1) * g.step };
};

export const messageOf = (e: unknown) => (e instanceof CuzkError ? e.message : 'Stahování se nepovedlo.');

/** Dotáhne, co v oblasti chybí; části na sobě nezávisí a co se stáhlo, zůstane i při výpadku jiné. */
export async function loadArea(net: Net, area: Area, want: Want, today: string, report: (j: Job) => void) {
  const box = boxAround(area.center, AREA);
  const job = async (key: JobKey, work: () => Promise<void>) => {
    report({ key, state: 'run', text: 'stahuji…' });
    try {
      await work();
      report({ key, state: 'ok', text: 'staženo' });
    } catch (e) {
      report({ key, state: 'fail', text: messageOf(e) });
    }
  };
  const jobs: Promise<void>[] = [];
  if (!area.parcels && want.parcels)
    jobs.push(job('parcels', async () => void (area.parcels = await fetchParcels(net, box))));
  if (!area.photo && want.photo)
    jobs.push(
      job('photo', async () => void (area.photo = { box, data: await fetchPhoto(net, box, PX.area) })),
    );
  if (!area.heights)
    jobs.push(
      job('heights', async () => {
        const h = await fetchHeights(net, area.center, AREA);
        area.heights = { id: '', kind: 'grid', origin: 'cuzk', fetched: today, ...h };
      }),
    );
  await Promise.all(jobs);
}

/** Ostrý snímek rámečku; když nejde, poslouží přehled oblasti. */
export async function framePhoto(net: Net, box: JtskBox, size: AreaSize, area: Area): Promise<Photo | null> {
  try {
    return { box, data: await fetchPhoto(net, box, PX[size]) };
  } catch {
    return area.photo ?? null;
  }
}

export const parcelsIn = (area: Area | null, grid: GridSource, want: Want): readonly NewParcel[] =>
  want.parcels ? (area?.parcels ?? []).filter((p) => touches(p, gridBox(grid))) : [];

/** Kolik bajtů přibude do projektu; snímek před stažením odhadne podle hustoty přehledu. */
export function addedBytes(grid: GridSource, area: Area | null, want: Want, size: AreaSize): number {
  const photo = want.photo ? ((area?.photo?.data.length ?? 0) * PX[size] ** 2) / PX.area ** 2 : 0;
  return grid.heights.length + JSON.stringify(parcelsIn(area, grid, want)).length + photo;
}

/** Nejnižší a nejvyšší terén pod domem (m Bpv); bez stěn v okruhu 5 m od středu. */
export function rangeUnder(
  grid: GridSource,
  georef: Georeference,
  center: JtskPoint,
  box: HouseShape['box'],
): readonly [number, number] | null {
  const [w, h] = box ? [box.x1 - box.x0, box.y1 - box.y0] : [10_000, 10_000];
  const c = jtskToLocal(georef, center);
  const zs: number[] = [];
  for (let i = 0; i <= 10; i++)
    for (let j = 0; j <= 10; j++) {
      const p = { x: c.x + (i / 10 - 0.5) * w, y: c.y + (j / 10 - 0.5) * h };
      const z = gridHeightAt(grid, ...toJtsk(georef, p));
      if (z !== null) zs.push(z);
    }
  return zs.length ? [Math.min(...zs), Math.max(...zs)] : null;
}

/** Síť, parcely a snímek jako parametry příkazů `terrain.*`. */
export function dataParams({ grid, parcels, photo }: Ready, today: string) {
  const { x0, y0, step, cols, rows, baseCm, heights } = grid;
  const from = { origin: 'cuzk', fetched: today } as const;
  return {
    grid: { x0, y0, step, cols, rows, baseCm, heights, ...from },
    parcels: parcels.map(({ number, cadastre, areaM2, rings }) => ({ number, cadastre, areaM2, rings, origin: from.origin })), // prettier-ignore
    ...(photo ? { image: { box: photo.box, data: photo.data, ...from } } : {}),
  };
}
