// Stav záložky Popisky (jen obrazovka, ne data projektu): kus v náhledu, přiblížení, vybraný řádek a poloha
// popisky v náhledu. Platí pro otevřený projekt (jedna session = jeden projekt).
import type { Id, LabelType, Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export type PreviewMode = 'zoom' | 'real';
export interface LabelUi {
  /** Kus v náhledu; null = první podle označení, `sampleKey(druh)` = vzorový kus. */
  pieceId: Id | null;
  mode: PreviewMode;
  /** Vybraný řádek (typ a pořadí); null = žádný. */
  row: { typeId: Id; index: number } | null;
  /** Popiska odtažená v náhledu: posun od středu kusu (okno, dveře: od výchozího místa) v mm na papíře. */
  offset: { typeId: Id; at: Vec2 } | null;
  /** Typ, který právě vznikl – název je připravený k přepsání. */
  fresh: Id | null;
  /** Typ, na jehož smazání se okno ptá. */
  deleting: Id | null;
}

const states = new WeakMap<Session, LabelUi>();

export function labelUi(s: Session): LabelUi {
  let u = states.get(s);
  if (!u) {
    u = { pieceId: null, mode: 'zoom', row: null, offset: null, fresh: null, deleting: null };
    states.set(s, u);
  }
  return u;
}

export function setLabelUi(s: Session, patch: Partial<LabelUi>) {
  Object.assign(labelUi(s), patch);
  s.changed();
}

/** Text na čáře stojí v náhledu rovnou vedle kusu, ať je vidět odkazová čára (maketa P14). */
const BESIDE: Vec2 = { x: 9, y: -12 };
const CENTER: Vec2 = { x: 0, y: 0 };

export const previewOffset = (s: Session, t: LabelType): Vec2 => {
  const { offset } = labelUi(s);
  if (offset?.typeId === t.id) return offset.at;
  return t.target === 'furniture' && t.shape.kind === 'shelf' ? BESIDE : CENTER;
};

/** Otevře Editor typů na typu popisky; náhled ukáže tento kus. */
export function editLabelType(s: Session, type: LabelType, pieceId: string | null) {
  setLabelUi(s, { pieceId, offset: null });
  openLabelType(s, type.id);
}

/** Otevře typ v seznamu. */
export function openLabelType(s: Session, id: Id | undefined, fresh = false) {
  if (!id) return;
  s.typeEditor = id;
  setLabelUi(s, { row: null, fresh: fresh ? id : null });
}
