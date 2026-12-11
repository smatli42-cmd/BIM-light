// Nástroj Kóta v editoru skříně (připomínka uživatele 2026-12-11 / 4): jako kóty v modelu – dva body
// s přichycením k rohům a hranám dílců, třetí klik odsadí kótovací čáru; kóta se uloží příkazem
// cabinet.addDim. Vybraná vlastní kóta (klik na číslo) jde smazat (Delete / koš). Jen stav rozhraní.
import { dimFromView, editorSnap, type CabinetDimView, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from './session.ts';

let tool: { cabinetId: Id; view: CabinetDimView | null; pts: Vec2[] } | null = null;
let picked: { cabinetId: Id; dimId: string } | null = null;

export const dimToolOn = (id: Id) => tool?.cabinetId === id;

/** Zapne / vypne nástroj Kóta. */
export function toggleDimTool(s: Session, id: Id) {
  tool = dimToolOn(id) ? null : { cabinetId: id, view: null, pts: [] };
  s.changed();
}

/** Esc: zahodí rozdělanou kótu, podruhé nástroj vypne; vrací, jestli něco udělal. */
export function escapeDimTool(s: Session, id: Id): boolean {
  if (!tool || tool.cabinetId !== id) return false;
  tool = tool.pts.length ? { ...tool, pts: [] } : null;
  s.changed();
  return true;
}

/** Body rozdělané kóty v pohledu (pro náhled). */
export const dimToolPoints = (id: Id, view: CabinetDimView): readonly Vec2[] =>
  tool?.cabinetId === id && tool.view === view ? tool.pts : [];

/** Přichycený bod pod kurzorem (souřadnice kresby pohledu). */
export function dimToolSnap(s: Session, id: Id, view: CabinetDimView, w: Vec2, tol: number): Vec2 {
  const c = s.model.cabinets?.[id];
  return c && tool?.pts.length !== 2 ? editorSnap(s.model, c, view, w, tol) : w;
}

/** Klik nástrojem: přidá bod; po třetím (odsazení) uloží kótu a začne další. */
export function dimToolClick(s: Session, id: Id, view: CabinetDimView, w: Vec2, tol: number) {
  const c = s.model.cabinets?.[id];
  if (!c || !tool || tool.cabinetId !== id) return;
  const p = dimToolSnap(s, id, view, w, tol);
  const pts = tool.view === view ? [...tool.pts, p] : [p];
  if (pts.length < 3) {
    tool = { ...tool, view, pts };
    return s.changed();
  }
  const [a, b, o] = pts as [Vec2, Vec2, Vec2];
  tool = { ...tool, pts: [] };
  s.run('cabinet.addDim', { cabinetId: id, ...dimFromView(s.model, c, view, a, b, o) });
}

/** Vybraná vlastní kóta skříně (po Zpět, které ji odebralo, už žádná). */
export function pickedDimOf(id: Id, s?: Session): string | null {
  if (picked?.cabinetId !== id) return null;
  const dimId = picked.dimId;
  if (s && !s.model.cabinets?.[id]?.dims?.some((d) => d.id === dimId)) return null;
  return dimId;
}

/** Vypne nástroj a zruší výběr kóty (zavření editoru). */
export function resetDimTool() {
  tool = null;
  picked = null;
}

export function pickDim(s: Session, id: Id, dimId: string | null) {
  picked = dimId ? { cabinetId: id, dimId } : null;
  s.changed();
}

/** Smaže vybranou kótu; vrací, jestli nějaká byla. */
export function deletePickedDim(s: Session, id: Id): boolean {
  const dimId = pickedDimOf(id, s);
  picked = null;
  if (!dimId) return false;
  return s.run('cabinet.deleteDims', { cabinetId: id, dimIds: [dimId] }).ok;
}
