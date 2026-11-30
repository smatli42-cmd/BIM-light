// Typ stěny vikýře (čelo a bočnice): dřevěná rámová stěna s izolací. Nepatří do výchozí knihovny typů
// (nový projekt by posunul id ostatních položek) – do projektu se zkopíruje při prvním vikýři, jako šablona
// okna. Vrstvy od referenční strany = od vnějšího líce (stěny vikýře se kreslí po vnějším líci dovnitř).
import type { IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putWallType } from '../model/update.ts';
import { wallTypeFromLibrary, type LibraryWallType } from '../wall-type/library.ts';

export const DORMER_WALL_TYPE: LibraryWallType = {
  key: 'dormer-200',
  name: 'Stěna vikýře 200',
  properties: { function: 'exterior', loadBearing: true, isExternal: true },
  layers: [
    { material: 'wood', thickness: 25, function: 'finish' },
    { material: 'mineral-wool', thickness: 160, function: 'core' },
    { material: 'plasterboard', thickness: 12.5, function: 'finish' },
  ],
};

/** Typ stěny vikýře v projektu (existující se použije, jinak se zkopíruje). */
export function dormerWallType(model: Model, newId: IdGenerator): { model: Model; typeId: string } {
  const found = Object.values(model.wallTypes).find((t) => t.source?.itemId === DORMER_WALL_TYPE.key);
  if (found) return { model, typeId: found.id };
  const mats = Object.values(model.materials);
  const byKey = (key: string) => mats.find((m) => m.source?.itemId === key)?.id ?? '';
  const t = wallTypeFromLibrary(DORMER_WALL_TYPE, byKey, newId);
  const mark = `S${Object.keys(model.wallTypes).length + 1}`;
  return { model: putWallType(model, { ...t, mark }), typeId: t.id };
}
