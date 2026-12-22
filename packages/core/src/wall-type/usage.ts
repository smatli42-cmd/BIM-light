// „Použití: N stěn“ se počítá z modelu, neukládá se (plán stěn Z1).
import type { DormerType } from '../dormer/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

/** Typy vikýřů, které mají typ stěny ve skladbě čela nebo bočnic. */
export const dormerTypesWithWall = (model: Model, typeId: Id): DormerType[] =>
  Object.values(model.dormerTypes ?? {}).filter(
    (t) => t.frontWallTypeId === typeId || t.cheekWallTypeId === typeId,
  );

/** Kolik stěn a typů vikýřů typ stěny používá (nález 11-1: odkaz z typu vikýře je také použití). */
export const wallTypeUsage = (model: Model, typeId: Id): number =>
  Object.values(model.elements).filter((e) => e.category === 'wall' && e.typeId === typeId).length +
  dormerTypesWithWall(model, typeId).length;

/** Typy, které nepoužívá žádná stěna ani typ vikýře (pro „Vyčistit nepoužité“). */
export const unusedWallTypes = (model: Model): Id[] =>
  Object.keys(model.wallTypes).filter((id) => wallTypeUsage(model, id) === 0);
