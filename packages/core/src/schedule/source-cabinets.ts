// Zdroj výkazu „dílce nábytku“ (návrh nábytku N2, vzor kap. 3a – legenda; základ 8): dílce skříní ze seznamu
// dílců (stejné dílce jedné skříně na jednom řádku) a kování jako samostatné řádky. Legenda dílců = výkaz
// seskupený podle skupiny dílců (korpus a záda, čela, sokl a dolištování, police …), materiálu, dekoru a hrany.
import { cabinetFittings } from '../cabinet/handles.ts';
import { cabinetParts } from '../cabinet/parts.ts';
import type { BoardRole, Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import { long, num, text, type ScheduleSourceDef } from './fields.ts';
import { STATUS_LABELS, variantLabel } from './source-walls.ts';
import { worktopRows } from './source-worktops.ts';
import type { ScheduleDef, ScheduleRow } from './types.ts';

/** Skupina dílců legendy (vzor výkresu atypu: korpusy a záda / dveře / sokly, dolištování / police). */
export const CABINET_PART_GROUPS: Readonly<Record<BoardRole, string>> = {
  carcass: '1 korpus a záda',
  back: '1 korpus a záda',
  door: '2 dvířka a čela',
  drawerFront: '2 dvířka a čela',
  plinth: '3 sokl a dolištování',
  filler: '3 sokl a dolištování',
  cover: '3 sokl a dolištování',
  // Připomínka uživatele (police 2): pevná (konstrukční) a nastavitelná (na kolících) zvlášť.
  shelfFixed: '4a police pevné',
  shelfAdjustable: '4b police nastavitelné (na kolících)',
  drawerBox: '5 korpusy zásuvek',
  // E4b, E4c: deska na stěnu a sklo (sklo dvířek, skleněné police, zrcadlo).
  panel: '1 korpus a záda',
  glass: '2b sklo a zrcadla',
  mirror: '2b sklo a zrcadla',
  // Stůl (A4): deska a podnož (patka, nohy a luby z profilu).
  tableTop: '6 deska stolu',
  base: '7 podnož',
};
const FITTINGS = '6 kování';
const UPHOLSTERY = '8 čalounění';
const GRAPHICS = '9 grafika na dílcích';
const groupOf = (kind: string) =>
  kind === 'upholstery' ? UPHOLSTERY : kind === 'graphic' ? GRAPHICS : FITTINGS;

function filtered(m: Model, def: ScheduleDef): Cabinet[] {
  const f = def.filter;
  return Object.values(m.cabinets ?? {}).filter(
    (c) =>
      (!f.storeyIds.length || f.storeyIds.includes(c.storeyId)) &&
      (!f.statuses.length || f.statuses.includes(c.status)) &&
      (f.variants === 'all' || c.variant.kind === 'main') &&
      (!f.cabinetIds?.length || f.cabinetIds.includes(c.id)),
  );
}

const common = (m: Model, c: Cabinet) => ({
  mark: c.mark,
  cabinet: c.name,
  storey: m.storeys[c.storeyId]?.name ?? '',
  status: STATUS_LABELS[c.status],
  variant: variantLabel(m, c),
});

function rows(m: Model, c: Cabinet): ScheduleRow[] {
  const boards = cabinetParts(m, c).map((p): ScheduleRow => ({
    ...common(m, c),
    position: p.position,
    group: CABINET_PART_GROUPS[p.role],
    name: p.name,
    material: p.material,
    legend: p.note ? `${p.material}, ${p.note}` : p.material,
    thickness: p.thickness,
    decor: p.decor,
    edge: p.edge,
    length: p.length,
    width: p.width,
    count: p.count,
    area: (p.length * p.width * p.count) / 1e6,
  }));
  const fittings = cabinetFittings(c, m).map((x): ScheduleRow => ({
    ...common(m, c),
    group: groupOf(x.kind),
    name: x.name,
    ...(x.material && { material: x.material }),
    legend: x.material ? `${x.name}, ${x.material}` : x.name,
    count: x.count,
    ...(x.kind === 'graphic' && { length: x.length, width: x.width }),
    ...(x.kind === 'upholstery' && {
      ...{ length: x.length, width: x.width, thickness: x.thickness, area: x.area },
    }),
  }));
  return [...boards, ...fittings];
}

export const CABINET_PARTS_SOURCE: ScheduleSourceDef = {
  label: 'Dílce nábytku',
  fields: [
    text('mark', 'Atyp'),
    text('cabinet', 'Skříň'),
    text('storey', 'Podlaží'),
    num('position', 'Poz.', '', 0, false),
    text('group', 'Skupina'),
    long('name', 'Dílec', 70),
    text('material', 'Materiál'),
    long('legend', 'Materiál / kování', 70),
    num('thickness', 'Tl.', 'mm', 0, false),
    text('decor', 'Dekor'),
    text('edge', 'Hrana'),
    num('length', 'Délka', 'mm', 0, false),
    num('width', 'Šířka', 'mm', 0, false),
    num('count', 'Počet', 'ks', 0),
    num('area', 'Plocha', 'm²', 2),
    text('status', 'Stav'),
    text('variant', 'Varianta'),
  ],
  rows: (m, def) => [...filtered(m, def).flatMap((c) => rows(m, c)), ...worktopRows(m, def)],
};

/**
 * Legenda dílců nábytku (vzor kap. 3a): po skupinách dílců, ne po kusech – skupina, materiál (u kování
 * název), tloušťka, dekor, hrana, počet a plocha. Výkaz jako ostatní – jde upravit a položit na výkres.
 */
export const CABINET_LEGEND_FIELDS = [
  'mark',
  'group',
  'legend',
  'thickness',
  'decor',
  'edge',
  'count',
  'area',
];
export const cabinetLegendDef = (name = 'Legenda dílců nábytku') => ({
  source: 'cabinet-parts' as const,
  name,
  fields: CABINET_LEGEND_FIELDS,
  groupBy: ['mark', 'group', 'legend', 'thickness', 'decor', 'edge'],
  itemize: false,
});
