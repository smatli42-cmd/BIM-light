// Stav okna Editor značky typu předmětu (STAV-predmety P2 4, Rozhodl Code 9): typ, podrobnost, nástroj, role
// čáry, vybraný tvar a rozkreslené body. Model mění jen příkazy itemType.setSymbol / resetSymbol (Ctrl+Z);
// geometrii (přichycení, oblouk 3 body, výběr) počítá jádro.
import {
  finishDraft,
  pickSymbolShape,
  pointsNeeded,
  snapSymbolPoint,
  symbolUnderlay,
  typeSymbol,
  type Id,
  type SymbolDetail,
  type SymbolLineRole,
  type SymbolShape,
  type SymbolTool,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export interface SymbolEditorState {
  typeId: Id;
  detail: SymbolDetail;
  tool: SymbolTool;
  role: SymbolLineRole;
  selected: number;
  draft: Vec2[];
  hover: Vec2 | null;
}

const opened = new WeakMap<Session, SymbolEditorState>();

export function openSymbolEditor(s: Session, typeId: Id, detail: SymbolDetail = 'medium') {
  opened.set(s, { typeId, detail, tool: 'line', role: 'inner', selected: -1, draft: [], hover: null });
  s.changed();
}

export function closeSymbolEditor(s: Session) {
  opened.delete(s);
  s.changed();
}

/** Otevřené okno (typ musí existovat), nebo null. */
export function symbolEditor(s: Session): SymbolEditorState | null {
  const st = opened.get(s);
  if (st && !s.model.itemTypes[st.typeId]) opened.delete(s);
  return st && s.model.itemTypes[st.typeId] ? st : null;
}

/** Zpět / Znovu v okně: vybraný a rozkreslený tvar se zahodí (ukazovaly by na jiný seznam tvarů). */
export function symbolHistory(s: Session, redo: boolean) {
  const st = opened.get(s);
  if (st) Object.assign(st, { selected: -1, draft: [] });
  if (redo) s.redo();
  else s.undo();
  s.changed();
}

/** Bod pod myší pro náhled kreslení (jen u kreslicích nástrojů a jen při změně). */
export function setHover(s: Session, p: Vec2 | null) {
  const st = opened.get(s);
  if (!st) return;
  const q = st.tool === 'select' ? null : p;
  if (q?.x === st.hover?.x && q?.y === st.hover?.y) return;
  st.hover = q;
  s.changed();
}

/** Platná značka typu pro podrobnost okna (vlastní nebo generovaná). */
export function currentSymbol(s: Session, st: SymbolEditorState) {
  const t = s.model.itemTypes[st.typeId];
  if (!t) return null;
  const sym = typeSymbol(t, st.detail);
  // Podklad: průmět 3D geometrie typu (P3 1) – jen k přichycení a kreslení, neukládá se.
  return { ...sym, guides: symbolUnderlay(t, sym.width, sym.depth) };
}

export function setEditor(s: Session, change: Partial<SymbolEditorState>) {
  const st = opened.get(s);
  if (!st) return;
  Object.assign(st, change);
  if (change.tool || change.detail) Object.assign(st, { draft: [], selected: -1 });
  s.changed();
}

/** Uloží tvary značky okna jedním příkazem itemType.setSymbol (jeden krok Zpět). */
export function saveSymbol(s: Session, st: SymbolEditorState, shapes: readonly SymbolShape[]) {
  const sym = currentSymbol(s, st);
  if (!sym) return;
  s.run('itemType.setSymbol', {
    typeId: st.typeId,
    detail: st.detail,
    shapes,
    width: sym.width,
    depth: sym.depth,
  });
}

/** Dokončí rozkreslený tvar (Enter, dvojklik, poslední bod nástroje) a uloží ho jedním krokem Zpět. */
export function finishSymbolDraft(s: Session) {
  const st = opened.get(s);
  const sym = st && currentSymbol(s, st);
  if (!st || !sym) return;
  const shape = finishDraft(st.tool, st.draft, st.role);
  st.draft = [];
  if (shape) saveSymbol(s, st, [...sym.shapes, shape]);
  s.changed();
}

/** Klik do náhledu: výběr tvaru, nebo další bod rozkresleného tvaru (přichycený). */
export function symbolClick(s: Session, p: Vec2, tol: number) {
  const st = opened.get(s);
  const sym = st && currentSymbol(s, st);
  if (!st || !sym) return;
  if (st.tool === 'select') {
    st.selected = pickSymbolShape(sym.shapes, p, tol);
    s.changed();
    return;
  }
  const q = snapSymbolPoint(p, sym.shapes, tol, sym.guides);
  const first = st.draft[0];
  st.draft = [...st.draft, q];
  const need = pointsNeeded(st.tool);
  const closesLine =
    st.tool === 'line' && st.draft.length >= 3 && first && q.x === first.x && q.y === first.y;
  if ((need && st.draft.length >= need) || closesLine) finishSymbolDraft(s);
  else s.changed();
}

export function deleteSelectedShape(s: Session) {
  const st = opened.get(s);
  const sym = st && currentSymbol(s, st);
  if (!st || !sym || st.selected < 0) return;
  const shapes = sym.shapes.filter((_, i) => i !== st.selected);
  st.selected = -1;
  saveSymbol(s, st, shapes);
}

export function resetSymbol(s: Session) {
  const st = opened.get(s);
  if (!st) return;
  st.selected = -1;
  st.draft = [];
  s.run('itemType.resetSymbol', { typeId: st.typeId, detail: st.detail });
}
