// Typy vikýřů v projektu (základ 21): výchozí typ z knihovny se zkopíruje s prvním vikýřem, dál se typy
// zakládají, duplikují a mění příkazy dormerType.*. Skladby dílů vikýře (typ stěny čela, bočnic a střechy)
// se berou z typu; střecha bez typu má skladbu hlavní střechy.
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Roof } from '../roof/types.ts';
import type { Dormer, DormerKind, DormerType } from './types.ts';
import { dormerWallType } from './wall-type.ts';

export const DORMER_TYPE_LIBRARY_ID = 'bim-light-dormers';

/** Výchozí typ podle české praxe (Rozhodl Code k potvrzení, otázka 4 návrhu). */
export const DEFAULT_DORMER_TYPE = { key: 'shed-frame', name: 'Pultový – dřevěná rámová stěna' } as const;

export const putDormerType = (m: Model, t: DormerType): Model => ({
  ...m,
  dormerTypes: { ...m.dormerTypes, [t.id]: t },
});

/** Další volná značka V1, V2… */
export function nextDormerMark(m: Model): string {
  const used = new Set(Object.values(m.dormerTypes ?? {}).map((t) => t.mark));
  let i = 1;
  while (used.has(`V${i}`)) i++;
  return `V${i}`;
}

/** Výchozí typ vikýře v projektu (existující se použije, jinak se zkopíruje i s typem stěny). */
export function defaultDormerType(model: Model, newId: IdGenerator): { model: Model; typeId: Id } {
  const types = Object.values(model.dormerTypes ?? {});
  const found = types.find((t) => t.source?.itemId === DEFAULT_DORMER_TYPE.key) ?? types[0];
  if (found) return { model, typeId: found.id };
  const wt = dormerWallType(model, newId);
  const t: DormerType = {
    id: newId(),
    name: DEFAULT_DORMER_TYPE.name,
    mark: nextDormerMark(wt.model),
    kind: 'shed',
    frontWallTypeId: wt.typeId,
    cheekWallTypeId: wt.typeId,
    roofTypeId: null,
    source: { libraryId: DORMER_TYPE_LIBRARY_ID, itemId: DEFAULT_DORMER_TYPE.key, version: 1 },
  };
  return { model: putDormerType(wt.model, t), typeId: t.id };
}

/** Skladby dílů vikýře spočítané z typu (chybějící typ = první typ stěny a hlavní střecha). */
export interface DormerSpec {
  readonly kind: DormerKind;
  readonly frontWallTypeId: Id;
  readonly cheekWallTypeId: Id;
  readonly roofTypeId: Id;
}

export function dormerSpec(
  model: Model,
  d: Pick<Dormer, 'settings'>,
  main: Pick<Roof, 'typeId'>,
): DormerSpec {
  const t = model.dormerTypes?.[d.settings.typeId];
  const wall = Object.keys(model.wallTypes)[0] ?? '';
  return {
    kind: t?.kind ?? 'shed',
    frontWallTypeId: t?.frontWallTypeId ?? wall,
    cheekWallTypeId: t?.cheekWallTypeId ?? wall,
    roofTypeId: t?.roofTypeId ?? main.typeId,
  };
}

/** Kolik vikýřů používá typ. */
export const dormerTypeUsage = (m: Model, typeId: Id): number =>
  Object.values(m.dormers ?? {}).filter((d) => d.settings.typeId === typeId).length;
