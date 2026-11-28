// Dočasné skrytí / izolace v okně (Revit „Dočasně skrýt / izolovat“ HH / HI / HR, Archicad „Skrýt
// vybrané“ / „Zobrazit jen výběr“): stav pohledu (půdorys, řez, 3D), ne změna prvků. Jen zobrazení –
// napojení, ořezy stěn střechou a výpočty se počítají z celého modelu (skrytá střecha stěny dál ořízne).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

/** `hide` = tyto prvky skrýt; `isolate` = ukázat jen tyto prvky. */
export interface TempVisibility {
  readonly mode: 'hide' | 'isolate';
  readonly elementIds: readonly Id[];
}

/**
 * Prvky, podle kterých se řídí viditelnost položky: otvor ve stěně patří hostiteli, otvor v deskách
 * deskám, značka stěně. Ostatní (stěna, deska, střecha, trám, místnost…) samy sobě. Neznámé id = [].
 */
export function tempOwners(model: Model, id: Id): readonly Id[] {
  if (model.elements[id] || model.rooms[id]) return [id];
  const o = model.openings[id];
  if (o) return [id, o.hostId];
  const so = model.slabOpenings[id];
  if (so) return [id, ...so.hostIds];
  const tag = model.wallTags[id];
  if (tag) return [tag.wallId];
  return [];
}

/**
 * Ukáže dočasný stav okna položku `id`? Anotace a značky řezů (nejsou to prvky modelu) zůstanou vždy;
 * skrytý hostitel skryje i své otvory, izolovaný hostitel je ukáže.
 */
export function tempShows(model: Model, temp: TempVisibility | null | undefined, id: Id): boolean {
  if (!temp) return true;
  const owners = tempOwners(model, id);
  if (owners.length === 0) return true;
  const set = new Set(temp.elementIds);
  const hit = owners.some((x) => set.has(x));
  return temp.mode === 'hide' ? !hit : hit;
}

/** Další stav po „skrýt“: přidá do skrytých; v izolaci je z izolovaných odebere (jako Revit HH). */
export function tempHide(temp: TempVisibility | null | undefined, ids: readonly Id[]): TempVisibility | null {
  if (temp?.mode === 'isolate') {
    const gone = new Set(ids);
    const left = temp.elementIds.filter((x) => !gone.has(x));
    return left.length ? { mode: 'isolate', elementIds: left } : null;
  }
  const all = [...new Set([...(temp?.elementIds ?? []), ...ids])];
  return all.length ? { mode: 'hide', elementIds: all } : null;
}

/** Další stav po „izolovat“: ukázat jen tyto prvky (předchozí dočasný stav se nahradí). */
export const tempIsolate = (ids: readonly Id[]): TempVisibility | null =>
  ids.length ? { mode: 'isolate', elementIds: [...new Set(ids)] } : null;
