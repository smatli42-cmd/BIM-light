// Druh typu v kostře okna (docs/maketa-editor-typu-ostatni.md, část 1): co musí dodat, kontext jeho sekcí a tabulka
// číselných polí, kterou sdílí pole, kóta v náhledu i zkušební běh rozepsané hodnoty. Každá změna je příkaz (základ 6).
import type { Id, Model } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import type { Session } from '../../../session/session.ts';
import type { FieldHint } from '../../field-picture/active-field.ts';
import type { Unit } from '../../field-picture/number-step.ts';
import type { PanelStore } from '../../field-picture/panel-memory.ts';
import type { NumDef } from '../layer-types/fields.ts';
import { bestMatch } from './keys.ts';
import type { HeadProps } from './ShellHead.tsx';
import type { DimField, TypeGroup, TypeSection, TypeView } from './types.ts';

/** Číselné pole; bez jednotky mm. */
export interface FieldDef extends NumDef {
  readonly unit?: Unit;
}

export interface KindCtx {
  readonly s: Session;
  readonly m: Model;
  readonly id: Id;
  readonly defs: readonly FieldDef[];
  /** Hodnota právě psaná do kóty v náhledu – pole vpravo se mění zároveň. */
  readonly typed: (id: string) => number | undefined;
}

export interface KindEditor {
  /** Otevřený typ; null = projekt žádný nemá. */
  readonly current: (s: Session) => Id | null;
  readonly groups: (m: Model) => TypeGroup[];
  readonly head: (s: Session, id: Id) => HeadProps;
  readonly defs: (m: Model, id: Id) => FieldDef[];
  /** Pohledy typu v modelu `m` (s rozepsanou hodnotou). */
  readonly views: (m: Model, id: Id, s: Session) => TypeView[];
  readonly help: (m: Model, id: Id) => Readonly<Record<string, FieldHint>>;
  readonly sections: (c: KindCtx) => TypeSection[];
  readonly create: (s: Session, close: () => void) => ComponentChildren;
  readonly memory: PanelStore;
  readonly empty: string;
  /** Nápověda v poli hledání a text, ve kterém se hledá navíc. */
  readonly find?: string;
  readonly findIn?: (m: Model, id: Id) => string;
  /** Klik na díl nebo kótu v náhledu – kromě otevření sekce. */
  readonly onPart?: (s: Session, id: Id, d: string) => void;
  /** Vlastní ovládání vpravo v liště pohledů. */
  readonly aside?: (s: Session, id: Id) => ComponentChildren;
}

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
