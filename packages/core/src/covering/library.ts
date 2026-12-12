// Výchozí knihovna úprav povrchů (vymyšlená data): materiály povrchů a typy úprav. Barvu a formát dlaždic
// dává povrch (Rozhodl Code 24): materiál má výchozí povrch, typ úpravy s jiným formátem vlastní. Projekt dostane kopie
// s odkazem na původ (základ 21); id jsou stabilní kvůli migraci a scénám. Materiál, který projekt už má
// stejného jména (Sádrokarton), se použije a nový se nezakládá. Materiály jsou v kategorii Povrchové úpravy
// (rozhodnutí uživatele 2026-12-08); tenké úpravy se v řezu nešrafují (výchozí „bez šrafy“).
import type { Id } from '../ids/index.ts';
import { FINISH_CATEGORY, NO_PHYSICS, type Material, type MaterialPhysicsKey } from '../material/types.ts';
import type { CoveringType } from './types.ts';

export const COVERING_LIBRARY_ID = 'bim-light-coverings';

type Phys = Partial<Record<MaterialPhysicsKey, number>>;

/** Výchozí šrafa materiálu úpravy: bez šrafy (úprava nemá tloušťku, v řezu je nanejvýš čára). */
export const FINISH_HATCH = 'hatch.bez-srafy';

const mat = (
  id: Id,
  name: string,
  color: string,
  look: string,
  hatchId = FINISH_HATCH,
  phys: Phys = {},
): Material => ({
  id,
  name,
  category: FINISH_CATEGORY,
  color,
  hatchId,
  hatchPen: 1,
  lineColor: null,
  fillColor: null,
  transparent3D: false,
  joinLevelId: null,
  ...NO_PHYSICS,
  ...phys,
  appearanceId: `povrch.${look}`,
  note: '',
  source: { libraryId: COVERING_LIBRARY_ID, itemId: id, version: 1 },
});

/** Orientační λ, ρ, c, μ obecných druhů (ČSN 73 0540-3); malby, vinyl a kazety neurčeno. */
const PLASTER: Phys = { lambda: 0.88, density: 2000, heatCapacity: 840, mu: 19 };
const CERAMIC: Phys = { lambda: 1.01, density: 2000, heatCapacity: 840, mu: 200 };

/** Materiály povrchových úprav (jen pro úpravy, ne pro vrstvy stěn). */
export const COVERING_MATERIALS: readonly Material[] = [
  mat('mat-cov-paint-white', 'Malba bílá', '#f3f1ea', 'malba-bila'),
  mat('mat-cov-paint-beige', 'Malba béžová', '#e9dcc3', 'malba-bezova'),
  // Štuková (tenkovrstvá) omítka jako úprava; jádrová omítka „Omítka“ je materiál skladby (Omítky).
  mat('mat-cov-plaster', 'Omítka štuková', '#d8cfc0', 'omitka-stukova', FINISH_HATCH, PLASTER),
  mat('mat-cov-tile-white', 'Obklad keramický bílý', '#e6edf0', 'obklad-300x600-bily', FINISH_HATCH, CERAMIC),
  mat('mat-cov-tile-grey', 'Dlažba keramická šedá', '#9b9890', 'dlazba-600-seda', FINISH_HATCH, CERAMIC),
  mat('mat-cov-vinyl-oak', 'Vinyl dub', '#b8946a', 'vinyl-dub'),
  mat('mat-cov-plasterboard', 'Sádrokarton', '#cfcfc8', 'sadrokarton', 'hatch.sadrokarton', {
    lambda: 0.22,
    density: 750,
    heatCapacity: 1060,
    mu: 9,
  }),
  mat('mat-cov-skim-grey', 'Stěrka cementová šedá', '#bdbab3', 'sterka-seda', FINISH_HATCH, PLASTER),
  mat('mat-cov-mineral-tile', 'Kazeta minerální bílá', '#efeee8', 'kazety-600'),
];

const t = (
  id: Id,
  name: string,
  kind: CoveringType['kind'],
  materialId: Id,
  extra: Pick<CoveringType, 'appearanceId' | 'align'> = {},
): CoveringType => ({
  id,
  name,
  kind,
  materialId,
  ...extra,
  source: { libraryId: COVERING_LIBRARY_ID, itemId: id, version: 1 },
});

/**
 * Výchozí typy úprav (materialId = id z COVERING_MATERIALS; při kopii se přemapuje podle jména). Bez
 * appearanceId platí výchozí povrch materiálu; formát dlaždic je u povrchu (Rozhodl Code 24).
 */
export const COVERING_TYPE_LIBRARY: readonly CoveringType[] = [
  t('cov-paint-white', 'Malba bílá', 'paint', 'mat-cov-paint-white'),
  t('cov-paint-beige', 'Malba béžová', 'paint', 'mat-cov-paint-beige'),
  t('cov-plaster', 'Omítka štuková', 'plaster', 'mat-cov-plaster'),
  t('cov-tiling-300x600', 'Obklad 300×600 bílý', 'tiling', 'mat-cov-tile-white', { align: 'corner' }),
  t('cov-floor-tiles-600', 'Dlažba 600×600 šedá', 'floor-tiles', 'mat-cov-tile-grey', { align: 'center' }),
  t('cov-vinyl-oak', 'Vinyl dub', 'flooring', 'mat-cov-vinyl-oak'),
  // Hladký podhled: povrch bez šrafy (sádrokarton), kazetový: povrch s dílcem (rastr os, spára = profil).
  t('cov-ceiling-sdk', 'Podhled SDK', 'ceiling', 'mat-cov-plasterboard'),
  t('cov-ceiling-grid-600', 'Podhled kazetový 600×600', 'ceiling', 'mat-cov-mineral-tile', {
    align: 'center',
  }),
  t('cov-ceiling-grid-1200', 'Podhled kazetový 600×1200', 'ceiling', 'mat-cov-mineral-tile', {
    appearanceId: 'povrch.kazety-600x1200',
    align: 'center',
  }),
  t('cov-skim-grey', 'Stěrka cementová šedá', 'skim', 'mat-cov-skim-grey'),
  t('cov-skirting-tiles', 'Sokl z dlažby', 'skirting', 'mat-cov-tile-grey', {
    appearanceId: 'povrch.sokl-600x80-sedy',
    align: 'corner',
  }),
];

/**
 * Doplní do materiálů projektu chybějící materiály úprav (jen ty, které typy knihovny používají; `lib`
 * a `libraryMaterials` nahradí knihovnu zmrazeným obsahem staré migrace) a vrátí typy úprav s odkazem na
 * materiál projektu (stejné jméno = stejný materiál).
 */
export function coveringLibraryFor(
  materials: Readonly<Record<Id, Material>>,
  lib: readonly CoveringType[] = COVERING_TYPE_LIBRARY,
  libraryMaterials: readonly Material[] = COVERING_MATERIALS,
): {
  materials: Record<Id, Material>;
  types: Record<Id, CoveringType>;
} {
  const out: Record<Id, Material> = { ...materials };
  const idOf = new Map<Id, Id>();
  const used = new Set(lib.map((t) => t.materialId));
  for (const m of libraryMaterials.filter((x) => used.has(x.id))) {
    const same = Object.values(out).find((o) => o.name === m.name);
    if (!same) out[m.id] = m;
    idOf.set(m.id, same?.id ?? m.id);
  }
  const types = lib.map((c) => ({
    ...c,
    materialId: idOf.get(c.materialId ?? '') ?? null,
  }));
  return { materials: out, types: Object.fromEntries(types.map((c) => [c.id, c])) };
}
