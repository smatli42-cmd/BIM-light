// Základová deska z okna Založit pod stěnami (návrh 3.2): železobeton 150 na štěrku 150 na vnějším líci nosné
// vrstvy obvodových stěn. Typ přijde do projektu, až když je potřeba.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { LibrarySlabType } from '../slab/library.ts';
import { allSlabs } from '../slab/queries.ts';
import { allWalls } from '../wall/queries.ts';
import { isBearing, wallPlace } from './candidates.ts';

export const BASE_SLAB: LibrarySlabType = {
  key: 'rc-base-150',
  name: 'Základová deska 150',
  mark: 'ZD1',
  slabFunction: 'structure',
  loadBearing: true,
  layers: [
    { material: 'gravel', thickness: 150, function: 'finish' },
    { material: 'reinforced-concrete', thickness: 150, function: 'core' },
  ],
};

/** Má podlaží nosnou desku pod sebou (u základů)? Pak se nová nezakládá. */
export const hasBaseSlab = (m: Model, storeyId: Id): boolean =>
  allSlabs(m).some(
    (s) =>
      s.storeyId === storeyId &&
      s.variant.kind === 'main' &&
      s.slabFunction === 'structure' &&
      s.topOffset <= 0 &&
      !!m.slabTypes[s.typeId]?.loadBearing,
  );

/** Obvodové nosné stěny podlaží, po kterých deska vede. */
export const outerWallIds = (m: Model, storeyId: Id): Id[] =>
  allWalls(m)
    .filter((w) => w.storeyId === storeyId && w.variant.kind === 'main' && w.status !== 'demolished')
    .filter((w) => isBearing(m, w) && wallPlace(m, w) !== 'střední')
    .map((w) => w.id);
