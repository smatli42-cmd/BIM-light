// Typ vřetenového schodiště (K4b, navrh-schodiste-ai-2 2.7: vřetenové = vřeteno ve středu + klínové stupně):
// předvolba Vřetenové bez zadaného typu vezme typ projektu se skladbou s vřetenem, jinak ho založí – kopie
// typu z knihovny se skladbou „Vřetenové“ (základ 21: původ skladby v `assembly.key`) a sadou pravidel pro
// vedlejší schodiště. Ostatní typy zůstanou.
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { spindleOf } from './checks-spindle.ts';
import { defaultStairType, putStairType, stairTypeFromLibrary } from './library.ts';
import { assemblyFromLibrary } from './parts/library.ts';
import { stairTypeName, syncLegacy } from './parts/sync.ts';

export const SPIRAL_ASSEMBLY = 'vretenove';

/** Typ s vřetenem v projektu (najde, nebo založí). */
export function spiralStairType(model: Model, newId: IdGenerator): { model: Model; typeId: Id } {
  const found = Object.values(model.stairTypes ?? {}).find((t) => spindleOf(t));
  if (found) return { model, typeId: found.id };
  const base = defaultStairType(model, newId);
  const r = stairTypeFromLibrary(base.model, newId, 'konzolove');
  const t = r.model.stairTypes[r.typeId];
  const asm = assemblyFromLibrary(r.model, SPIRAL_ASSEMBLY);
  if (!t || !asm) return base;
  // Vřetenové je vedlejší schodiště (ČSN 73 4130) – sada pravidel „vedlejší a do podkroví“, když v projektu je.
  const rules = Object.values(r.model.stairRules ?? {}).find((x) => x.key === 'csn-podkrovi');
  const next = syncLegacy(
    { ...t, ...(rules ? { rulesId: rules.id, riserMax: rules.riserMax, treadMin: rules.treadMin } : {}) },
    asm,
  );
  return { model: putStairType(r.model, { ...next, name: stairTypeName(next) }), typeId: t.id };
}
