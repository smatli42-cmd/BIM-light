// Vzhled typu úpravy povrchu z povrchu (Rozhodl Code 24, pokyn uživatele 2026-12-12 „sjednotit povrchy“):
// typ úpravy odkazuje na povrch, jinak platí výchozí povrch materiálu, jinak barva materiálu – stejný řetěz
// jako barva plochy ve 3D (Rozhodl Code 23). Formát dlaždic, spára, vazba a natočení jsou z povrchu, takže
// obklad má v pohledu, ve 3D i ve výkresu obkladu stejný formát; typ úpravy přidává jen zarovnání.
import { appearanceModule } from '../appearance/pattern.ts';
import { findAppearance } from '../appearance/project.ts';
import type { Appearance } from '../appearance/types.ts';
import { LINES_TO_BLACK, mixColor } from '../material/colors.ts';
import type { Model } from '../model/types.ts';
import { TILED_KINDS, type CoveringType, type TileFormat } from './types.ts';

/** Povrch typu úpravy: vlastní, jinak výchozí povrch materiálu; nic = jen barva materiálu. */
export function coveringAppearance(model: Model, t: CoveringType): Appearance | undefined {
  const id = t.appearanceId || model.materials[t.materialId ?? '']?.appearanceId;
  return id ? findAppearance(model.display, id) : undefined;
}

/** Barva typu úpravy: povrch, jinak materiál; null = typ nemá ani jedno. */
export const coveringColor = (model: Model, t: CoveringType): string | null =>
  coveringAppearance(model, t)?.color ?? model.materials[t.materialId ?? '']?.color ?? null;

/** Kód odstínu NCS / RAL typu úpravy (z povrchu); prázdný = neurčeno. */
export const coveringShade = (model: Model, t: CoveringType): string =>
  coveringAppearance(model, t)?.colorRef ?? '';

/** Formát spárořezu typu úpravy z povrchu; null = druh bez spárořezu nebo povrch bez šrafy z dílců. */
export function coveringTile(model: Model, t: CoveringType): TileFormat | null {
  if (!TILED_KINDS.includes(t.kind)) return null;
  const a = coveringAppearance(model, t);
  const m = a && appearanceModule(model.display, a);
  if (!a || !m || !(m.width > 0 && m.height > 0)) return null;
  return {
    width: m.width,
    height: m.height,
    joint: m.joint,
    jointColor: a.lineColor ?? mixColor(a.color, 0, LINES_TO_BLACK),
    align: t.align ?? 'corner',
    bond: m.bond ?? 'stack',
    rotation: a.angle,
  };
}
