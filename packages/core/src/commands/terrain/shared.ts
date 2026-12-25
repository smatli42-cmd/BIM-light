// Společné kroky příkazů terénu: terén v projektu, podklady, vzdálenost od stavby.
import type { Id } from '../../ids/index.ts';
import type { Georeference, Model } from '../../model/types.ts';
import type { Breakline } from '../../terrain/breakline-types.ts';
import { breaklinesProblem } from '../../terrain/valid-breakline.ts';
import { gridBox } from '../../terrain/grid.ts';
import type { PointSource } from '../../terrain/survey-types.ts';
import { isSurvey } from '../../terrain/survey/points.ts';
import type { Site, Terrain, TerrainSource } from '../../terrain/types.ts';
import { fail } from '../types.ts';
import { check } from './params.ts';

/** Nejdál od stavby (m) smí terén začínat: dál už ve 3D není co ukázat a poloha je nejspíš překlep. */
const MAX_DISTANCE = 2000;

export const siteOf = (m: Model): Site & { readonly terrain: Terrain } =>
  m.site?.terrain ? { ...m.site, terrain: m.site.terrain } : fail('not-found', 'V projektu není terén');

export function checkNear(g: Georeference, source: TerrainSource) {
  const b = gridBox(source);
  const away = (v: number, lo: number, hi: number) => Math.max(lo - v, 0, v - hi);
  const d = Math.hypot(away(-g.sjtskY, b.x0, b.x1), away(-g.sjtskX, b.y0, b.y1));
  if (d > MAX_DISTANCE)
    fail('invalid', `Terén je ${Math.round(d / 100) / 10} km od stavby. Zkontroluj polohu projektu.`);
}

/** Podklady v pořadí platnosti: sítě výšek odspodu, zaměření za nimi. */
export const ordered = (sources: readonly TerrainSource[]): TerrainSource[] => [
  ...sources.filter((s) => !isSurvey(s)),
  ...sources.filter(isSurvey),
];

export const withSources = (m: Model, site: Site & { terrain: Terrain }, sources: readonly TerrainSource[]): Model => ({
  ...m,
  site: { ...site, terrain: { ...site.terrain, sources: ordered(sources) } },
}); // prettier-ignore

/** Hrany jednoho zaměření nahradí novými; `null` = jen pryč. */
export function withEdges(m: Model, sourceId: Id, edges: readonly Breakline[] | null): Model {
  const site = siteOf(m);
  const { breaklines = [], ...terrain } = site.terrain;
  const next = [...breaklines.filter((l) => l.sourceId !== sourceId), ...(edges ?? [])];
  check(breaklinesProblem(next));
  return { ...m, site: { ...site, terrain: { ...terrain, ...(next.length && { breaklines: next }) } } };
}

export const sourceIndex = (t: Terrain, id: Id) => {
  const i = t.sources.findIndex((s) => s.id === id);
  return i < 0 ? fail('not-found', 'Podklad terénu neexistuje') : i;
};

/** Zaměření podle id; bez id jediné, které v projektu je. */
export function surveyOf(t: Terrain, id?: Id): PointSource {
  const list = t.sources.filter(isSurvey);
  if (id !== undefined) return list.find((s) => s.id === id) ?? fail('not-found', 'Zaměření neexistuje');
  if (!list.length) return fail('not-found', 'V terénu není zaměření');
  return list.length > 1 ? fail('invalid', 'Zaměření je víc, zadej sourceId') : (list[0] as PointSource);
}
