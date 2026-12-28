// Výřezy odebrané z výkresu obkladu (VO4, připomínka uživatele 2026-12-14; Revit Interior Elevation: smazání
// pohledu ze značky, Archicad Vnitřní pohled: výběr stran): seznam všech výřezů výkresu včetně skrytých
// s popisem pro člověka a kontrola nového seznamu skrytých (příkaz roomElevation.update › hidden).
import type { Model } from '../model/types.ts';
import { viewsOnly } from './front-panels.ts';
import { elevationPanels, type RoomElevationPanel } from './panels.ts';
import type { RoomElevation } from './types.ts';
import { LEGEND_KEY, panelLabel, PLAN_KEY } from './viewports.ts';

export interface ViewportEntry {
  readonly key: string;
  readonly kind: 'panel' | 'legend' | 'plan';
  readonly label: string;
}

/** Panely bez skrývání; chyba výpočtu = žádné (výkres ji ukáže v `skipped`). */
function allPanels(model: Model, e: RoomElevation): readonly RoomElevationPanel[] {
  const room = model.rooms[e.roomId];
  if (!room) return [];
  try {
    return elevationPanels(model, room, e.face, e.scale);
  } catch {
    return [];
  }
}

/** Všechny výřezy výkresu (i skryté) v pořadí pohledy A…, podlaha, strop, legenda, orientační půdorys. */
export function allViewports(model: Model, e: RoomElevation): ViewportEntry[] {
  const panels = viewsOnly(allPanels(model, e)).map((p): ViewportEntry => ({
    key: p.key,
    kind: 'panel',
    label: panelLabel(p),
  }));
  if (!panels.length) return [];
  return [
    ...panels,
    { key: LEGEND_KEY, kind: 'legend', label: 'Legenda' },
    { key: PLAN_KEY, kind: 'plan', label: 'Orientační půdorys' },
  ];
}

/** Skryté výřezy s popisem; klíč, který už výkres nemá (stěna zmizela), se vynechá – nic neskrývá. */
export function hiddenViewports(model: Model, e: RoomElevation): ViewportEntry[] {
  if (!e.hidden?.length) return [];
  const all = allViewports(model, e);
  return e.hidden.flatMap((key) => all.filter((v) => v.key === key));
}

/**
 * Nový seznam skrytých (bez duplicit): známé klíče výkresu; dřív skrytý klíč, který výkres už nemá (stěna
 * zmizela), se tiše vypustí. Aspoň jeden pohled musí zůstat. Vrací chybu jako text, jinak seznam.
 */
export function checkHidden(model: Model, e: RoomElevation, keys: readonly string[]): string[] | string {
  const all = allViewports(model, e);
  const unique = [...new Set(keys)];
  const bad = unique.find((k) => !all.some((v) => v.key === k) && !e.hidden?.includes(k));
  if (bad !== undefined) return `Výkres nemá výřez „${bad}“ (seznam: roomElevation.viewports)`;
  const panels = all.filter((v) => v.kind === 'panel');
  if (panels.length && panels.every((v) => unique.includes(v.key)))
    return 'Na výkrese musí zůstat aspoň jeden pohled (celý výkres smaže roomElevation.delete)';
  return unique.filter((k) => all.some((v) => v.key === k));
}
