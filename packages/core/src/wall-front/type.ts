// Typ předstěny podle hloubky (návrh kap. 3): dvakrát sádrokarton 12,5 na straně místnosti a rám s výplní. Do knihovny
// typů nového projektu nepatří, do projektu přijde s první předstěnou (jako rámová stěna vikýře).
import { loadLibraryType } from '../commands/wall-type/load.ts';
import { freeMark, freeTypeName } from '../commands/wall-type/shared.ts';
import { storeTypeCompositions } from '../composition/store.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putWallType } from '../model/update.ts';
import type { LibraryWallType } from '../wall-type/library.ts';

const BOARD = 12.5;
const KEY = 'wall-front';
/** Meze hloubky (mm): opláštění a aspoň tenký rám, nejvýš hluboká předstěna s instalační šachtou. */
export const FRONT_DEPTH = { min: 50, max: 600 } as const;

const layersOf = (depth: number): LibraryWallType => ({
  key: `${KEY}-${depth}`,
  name: `Předstěna ${String(depth).replace('.', ',')}`,
  properties: { function: 'partition' },
  layers: [
    { material: 'plasterboard', thickness: BOARD, function: 'finish' },
    { material: 'plasterboard', thickness: BOARD, function: 'finish' },
    { material: 'mineral-wool', thickness: depth - 2 * BOARD, function: 'core' },
  ],
});

/** Typ, který předstěně dal program podle hloubky. */
export const isFrontType = (m: Model, typeId: Id): boolean =>
  !!m.wallTypes[typeId]?.source?.itemId.startsWith(`${KEY}-`);

/** Typ předstěny hloubky `depth` v projektu; založí se jen, když v něm ještě není. */
export function frontType(m: Model, depth: number, newId: IdGenerator): { model: Model; typeId: Id } {
  const item = layersOf(depth);
  const size = (t: Model['wallTypes'][string]) =>
    (t.bands[0]?.layers ?? []).reduce((sum, l) => sum + l.thickness, 0);
  const found = Object.values(m.wallTypes).find(
    (t) => t.source?.itemId === item.key && t.bands.length === 1 && Math.abs(size(t) - depth) < 0.01,
  );
  if (found) return { model: m, typeId: found.id };
  const { model, type } = loadLibraryType(m, item, newId);
  const named = { ...type, mark: freeMark(model), name: freeTypeName(model, type.name) };
  const r = storeTypeCompositions(model, named);
  return { model: putWallType(r.model, r.type), typeId: type.id };
}
