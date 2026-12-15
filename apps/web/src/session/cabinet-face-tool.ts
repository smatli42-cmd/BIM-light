// Nástroj „Na plochu“ v editoru atypu (navrh-atyp-nabytek-2 3.6, A1c): zvolená akce (rozdělit, otvor, přidat
// desku) platí, dokud ji Esc nebo druhý klik na tlačítko nevypne. Jen stav rozhraní (neukládá se).
import type { FaceToolMode, Id } from '@bim-light/core';
import type { Session } from './session.ts';

let tool: { cabinetId: Id; mode: FaceToolMode } | null = null;

export const faceToolOf = (id: Id): FaceToolMode | null => (tool?.cabinetId === id ? tool.mode : null);

/** Zapne akci nástroje (null = vypne). */
export function setFaceTool(s: Session, id: Id, mode: FaceToolMode | null) {
  tool = mode ? { cabinetId: id, mode } : null;
  s.changed();
}

/** Esc: vypne nástroj; vrací, jestli byl zapnutý. */
export function escapeFaceTool(s: Session, id: Id): boolean {
  if (!faceToolOf(id)) return false;
  setFaceTool(s, id, null);
  return true;
}

/** Zavření editoru. */
export function resetFaceTool() {
  tool = null;
}
