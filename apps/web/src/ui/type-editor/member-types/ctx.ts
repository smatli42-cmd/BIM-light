// Společný základ editoru typů trámů a zábradlí (docs/maketa-editor-typu-ostatni.md 2.4 a 2.5): popis druhu (čím se
// typy liší pro hlavu a seznam), kontext sekcí a tabulka číselných polí, kterou sdílí pole, kóta v náhledu i zkušební
// běh rozepsané hodnoty. Každá změna je příkaz jádra (základ 6).
import type { Id, Model } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { Unit } from '../../field-picture/number-step.ts';
import type { NumDef } from '../layer-types/fields.ts';
import { bestMatch } from '../shell/keys.ts';
import type { DimField, TypeGroup } from '../shell/types.ts';

/** Číselné pole; bez jednotky mm. */
export interface FieldDef extends NumDef {
  readonly unit?: Unit;
}

export interface MemberType {
  readonly id: Id;
  readonly name: string;
  readonly mark: string;
}

/** Druh typu: předpona příkazů, kusy a seznam. */
export interface MemberKind {
  readonly command: 'beamType' | 'railingType';
  /** Parametr kopie s kusy, které na ni přejdou. */
  readonly ids: 'beamIds' | 'railingIds';
  /** Hodnota s.typeEditor, když projekt žádný typ nemá. */
  readonly tab: string;
  readonly types: (m: Model) => Readonly<Record<Id, MemberType>>;
  readonly pieces: (m: Model, id: Id) => readonly Id[];
  /** Kdo typ drží kromě kusů („nastavení krovu“); prázdné = nikdo. */
  readonly holders: (m: Model, id: Id) => string;
  readonly groups: (m: Model) => TypeGroup[];
}

export interface MemberCtx {
  readonly s: Session;
  readonly m: Model;
  readonly id: Id;
  readonly defs: readonly FieldDef[];
  /** Hodnota právě psaná do kóty v náhledu – pole vpravo se mění zároveň. */
  readonly typed: (id: string) => number | undefined;
  /** Změna typu příkazem update; `false` = jádro ji odmítlo. */
  readonly update: (patch: object) => boolean;
}

export const isUsed = (kind: MemberKind, m: Model, id: Id): boolean =>
  kind.pieces(m, id).length > 0 || kind.holders(m, id) !== '';

/** Pole kóty s klíči `d` (null = kóta se jen čte). */
export function dimFieldOf(s: Session, defs: readonly FieldDef[], d: string): DimField | null {
  const keys = defs.map((x) => x.k);
  const f = defs[bestMatch(d, keys)];
  if (!f) return null;
  return {
    id: f.id,
    label: f.label,
    unit: f.unit ?? 'mm',
    value: f.value,
    onSet: (v) => void s.run(f.command, f.params(v)),
  };
}
