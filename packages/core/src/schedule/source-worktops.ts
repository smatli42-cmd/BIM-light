// Pracovní desky ve výkazu dílců nábytku (E4e): každý kus desky (mezi spoji) je řádek skupiny „7 pracovní
// desky“ s přířezem délka × šířka × tloušťka – legenda i výpis atypu je tak ukážou stejně jako dílce skříní.
// Filtr skříní (legenda jedné skříně) vezme desky, které leží aspoň na jedné z vybraných skříní.
import { insideRing } from '../covering/clip-line.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import { cutoutLabel } from '../cutout/outline.ts';
import type { Model } from '../model/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import type { Worktop } from '../worktop/types.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

export const WORKTOP_GROUP = '7 pracovní desky';

/** Výřezy, jejichž střed leží v kusu desky (poznámka u přířezu). */
const cutoutsIn = (w: Worktop, outline: readonly PlanePolygon[]) =>
  (w.cutouts ?? []).filter((c) => outline.some((o) => insideRing(c, o.outer)));

function filtered(m: Model, def: ScheduleDef): Worktop[] {
  const f = def.filter;
  return Object.values(m.worktops ?? {}).filter(
    (w) =>
      (!f.storeyIds.length || f.storeyIds.includes(w.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(w.status)) &&
      (f.variants === 'all' || w.variant.kind === 'main') &&
      (!f.cabinetIds?.length || w.cabinetIds.some((id) => f.cabinetIds?.includes(id))),
  );
}

function rows(m: Model, w: Worktop): ScheduleRow[] {
  const g = worktopGeometry(m, w);
  const material = w.materialId ? (m.materials[w.materialId]?.name ?? '') : '';
  return (g?.pieces ?? []).map((p) => ({
    mark: w.mark,
    cabinet: w.name,
    storey: m.storeys[w.storeyId]?.name ?? '',
    status: STATUS_LABELS[w.status],
    variant: variantLabel(m, w),
    position: p.index,
    group: WORKTOP_GROUP,
    name: g && g.pieces.length > 1 ? `${w.name} – kus ${p.index}` : w.name,
    material,
    legend: [material, ...cutoutsIn(w, p.outline).map(cutoutLabel)].filter(Boolean).join(', '),
    thickness: w.thickness,
    decor: '',
    edge: '',
    length: p.length,
    width: p.width,
    count: 1,
    area: (p.length * p.width) / 1e6,
  }));
}

export const worktopRows = (m: Model, def: ScheduleDef): ScheduleRow[] =>
  filtered(m, def).flatMap((w) => rows(m, w));
