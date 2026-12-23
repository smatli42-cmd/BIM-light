// Výchozí skladby vikýře (etapa 1, `docs/navrh-vikyre.md`; Rozhodl Code k potvrzení – otázka 4): dřevěná
// rámová stěna čela a bočnic podle české praxe. Nepatří do výchozí knihovny typů (nový projekt by posunul id
// ostatních položek) – do projektu se zkopíruje s prvním typem vikýře, jako šablona okna. Vrstvy od
// referenční strany = od vnějšího líce (stěny vikýře se kreslí po vnějším líci dovnitř). Materiály jsou
// z knihovny projektu: OSB = Dřevo, KVH 60/160 s minerální vatou = Minerální vata (sloupky zatím jen ve
// skladbě – otázka 2, rozhodne etapa 2).
import { storeTypeCompositions } from '../composition/store.ts';
import type { IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putWallType } from '../model/update.ts';
import { wallTypeFromLibrary, type LibraryWallType } from '../wall-type/library.ts';
import type { WallType } from '../wall-type/types.ts';

export const DORMER_WALL_TYPE: LibraryWallType = {
  key: 'dormer-frame-260',
  name: 'Rámová stěna vikýře 260',
  properties: { function: 'exterior', loadBearing: true, isExternal: true },
  layers: [
    { material: 'plaster', thickness: 10, function: 'finish' },
    { material: 'insulation-eps', thickness: 60, function: 'insulation' },
    { material: 'wood', thickness: 15, function: 'finish' },
    { material: 'mineral-wool', thickness: 160, function: 'core' },
    { material: 'mat-roof-vapour', thickness: 1, function: 'insulation' },
    { material: 'plasterboard', thickness: 12.5, function: 'finish' },
  ],
};

/** Názvy materiálů, když projekt nemá kopii s odkazem na knihovnu (starší projekt, přejmenování). */
const BY_NAME: Readonly<Record<string, string>> = { 'mat-roof-vapour': 'Parozábrana' };

/** Typ i jeho skladba: bez ní by vrstvy nešly upravit (změna vrstvy je změna skladby). */
function stored(model: Model, t: WallType): { model: Model; typeId: string } {
  const r = storeTypeCompositions(model, t);
  return { model: putWallType(r.model, r.type), typeId: t.id };
}

/** Typ stěny vikýře v projektu (existující se použije, jinak se zkopíruje). */
export function dormerWallType(model: Model, newId: IdGenerator): { model: Model; typeId: string } {
  const found = Object.values(model.wallTypes).find((t) => t.source?.itemId === DORMER_WALL_TYPE.key);
  if (found?.bands.every((b) => b.compositionId)) return { model, typeId: found.id };
  if (found) return stored(model, found);
  const mats = Object.values(model.materials);
  const byKey = (key: string) =>
    (mats.find((m) => m.source?.itemId === key) ?? mats.find((m) => m.name === BY_NAME[key]))?.id ?? '';
  const item = { ...DORMER_WALL_TYPE, layers: DORMER_WALL_TYPE.layers.filter((l) => byKey(l.material)) };
  const t = wallTypeFromLibrary(item, byKey, newId);
  const mark = `S${Object.keys(model.wallTypes).length + 1}`;
  return stored(model, { ...t, mark });
}
