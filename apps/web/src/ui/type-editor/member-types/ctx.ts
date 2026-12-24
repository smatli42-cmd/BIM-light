// Společný základ editoru typů trámů a zábradlí (docs/maketa-editor-typu-ostatni.md 2.4 a 2.5): popis druhu (čím se
// typy liší pro hlavu a seznam) a kontext sekcí. Číselná pole jsou v shell/kind.ts.
import type { Id, Model } from '@bim-light/core';
import type { KindCtx } from '../shell/kind.ts';
import type { TypeGroup } from '../shell/types.ts';
import type { PieceWords } from '../shell/UseStrip.tsx';

export interface MemberType {
  readonly id: Id;
  readonly name: string;
  readonly mark: string;
}

/** Druh typu: předpona příkazů, kusy a seznam. */
export interface MemberKind {
  readonly command: 'beamType' | 'railingType' | 'stairType' | 'dormerType' | 'footingType';
  /** Parametr kopie s kusy, které na ni přejdou. */
  readonly ids: 'beamIds' | 'railingIds' | 'stairIds' | 'dormerIds' | 'footingIds';
  /** Hodnota s.typeEditor, když projekt žádný typ nemá. */
  readonly tab: string;
  readonly types: (m: Model) => Readonly<Record<Id, MemberType>>;
  readonly pieces: (m: Model, id: Id) => readonly Id[];
  /** Prvky, kterými se kus vybírá v modelu, když se nevybírá sám (vikýř = jeho stěny a střecha). */
  readonly elements?: (m: Model, piece: Id) => readonly Id[];
  /** Kdo typ drží kromě kusů („nastavení krovu“); prázdné = nikdo. */
  readonly holders: (m: Model, id: Id) => string;
  readonly groups: (m: Model) => TypeGroup[];
  /** Mazaný typ jde nahradit jen typem ze stejné skupiny (pas pasem, patka patkou). */
  readonly ownGroupOnly?: boolean;
  /** Jméno kusů typu v pruhu nad náhledem („5 pasů“); chybí = kusy. */
  readonly words?: (m: Model, id: Id) => PieceWords;
}

export interface MemberCtx extends KindCtx {
  /** Změna typu příkazem update; `false` = jádro ji odmítlo. */
  readonly update: (patch: object) => boolean;
}

export const isUsed = (kind: MemberKind, m: Model, id: Id): boolean =>
  kind.pieces(m, id).length > 0 || kind.holders(m, id) !== '';
