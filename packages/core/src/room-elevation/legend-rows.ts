// Rozpiska úprav výkresu obkladu (prvky stavby 9, krok A připomínek 2026-12-07): řádek za každý typ úpravy
// v pohledu – značka (pořadí), název, druh, formát, spára, plocha v pohledu a počty dlaždic (celé, řezané,
// úzké řezy). Počty jsou z téhož spárořezu jako výkaz dlaždic (covering/tiles.ts), jen za plochy v pohledu.
// Stejná data čte AI v dotazu `roomElevation.list › legend` a kresba pod výkresem (legend.ts).
import { tileCounts } from '../covering/tiles.ts';
import { COVERING_KIND_LABELS, type CoveringType } from '../covering/types.ts';
import type { Model } from '../model/types.ts';
import type { RoomElevationPanel } from './panels.ts';
import { coveringTile } from '../covering/look.ts';

export interface LegendRow {
  /** Pořadí v rozpisce (1, 2, …) – značka u vzorku. */
  readonly mark: string;
  readonly type: CoveringType;
  readonly kind: string;
  /** Formát „300×600“, nebo null (bez formátu). */
  readonly format: string | null;
  readonly joint: number | null;
  /** Plocha v tomto pohledu (mm²). */
  readonly area: number;
  /** Počty dlaždic; null = bez formátu. */
  readonly whole: number | null;
  readonly cut: number | null;
  readonly narrow: number | null;
}

/** Řádky rozpisky pro typy použité v panelech (pořadí podle prvního výskytu, A → D, podlaha, strop). */
export function legendRows(model: Model, panels: readonly RoomElevationPanel[]): LegendRow[] {
  // I ostění a boky nik (kolmé na pohled, nekreslí se) – výměra sedí s výkazem (krok D 2026-12-07).
  const surfaces = panels
    .flatMap((p) => [...p.surfaces, ...(p.counted?.surfaces ?? [])])
    .filter((s) => s.typeId);
  const tilings = panels.flatMap((p) => [...p.tilings, ...(p.counted?.tilings ?? [])]);
  const counts = new Map(tileCounts(tilings).map((t) => [t.typeId, t]));
  const ids = [...new Set(surfaces.map((s) => s.typeId as string))];
  const types = ids.flatMap((id) => (model.coveringTypes[id] ? [model.coveringTypes[id]] : []));
  return types.map((type, i) => {
    const c = counts.get(type.id);
    const t = c ? coveringTile(model, type) : undefined;
    return {
      mark: String(i + 1),
      type,
      kind: COVERING_KIND_LABELS[type.kind],
      format: t ? `${t.width}×${t.height}` : null,
      joint: t ? t.joint : null,
      area: surfaces.filter((s) => s.typeId === type.id).reduce((a, s) => a + s.area, 0),
      whole: c ? c.whole : null,
      cut: c ? c.cut : null,
      narrow: c ? c.narrow : null,
    };
  });
}
