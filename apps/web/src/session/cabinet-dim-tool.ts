// Nástroj Kóta v editoru skříně (připomínka uživatele 2026-12-11 / 4): řetězová kóta jako kóty v modelu –
// body se klikají za sebou s přichycením k rohům a hranám dílců; od druhého bodu nese kurzor kótovací čáru
// a klik mimo dílce (bez přichycení) nebo Enter ji usadí – i daleko mimo skříň; uloží se příkazem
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

/** Přichycený bod pod kurzorem (souřadnice kresby pohledu); null = bez přichycení. */
function snapped(s: Session, id: Id, view: CabinetDimView, w: Vec2, tol: number): Vec2 | null {
  const c = s.model.cabinets?.[id];
  const p = c ? editorSnap(s.model, c, view, w, tol) : w;
  return p.x === w.x && p.y === w.y ? null : p;
}

/** Bod pod kurzorem pro náhled: přichycený, jinak volný (od druhého bodu = poloha kótovací čáry). */
export function dimToolSnap(s: Session, id: Id, view: CabinetDimView, w: Vec2, tol: number): Vec2 {
  return snapped(s, id, view, w, tol) ?? w;
}

/** Uloží rozdělaný řetěz s kótovací čárou v bodě `o`; vrací, jestli bylo co uložit. */
export function dimToolFinish(s: Session, id: Id, o: Vec2 | null): boolean {
  const c = s.model.cabinets?.[id];
  if (!c || !tool || tool.cabinetId !== id || !tool.view || tool.pts.length < 2 || !o) return false;
  const { view, pts } = tool;
  // Rozdělaný řetěz zmizí jen po uložení; chybu (body bez rozdílu podél kóty) ukáže hláška.
  if (s.run('cabinet.addDim', { cabinetId: id, ...dimFromView(s.model, c, view, pts, o) }).ok)
    tool = { ...tool, pts: [] };
  return true;
}

/** Klik nástrojem: přichycený bod přidá do řetězu; od dvou bodů klik bez přichycení kótu usadí. */
export function dimToolClick(s: Session, id: Id, view: CabinetDimView, w: Vec2, tol: number) {
  if (!tool || tool.cabinetId !== id) return;
  const p = snapped(s, id, view, w, tol);
  const pts = tool.view === view ? tool.pts : [];
  if (!p && pts.length >= 2) return void dimToolFinish(s, id, w);
  tool = { ...tool, view, pts: [...pts, p ?? w] };
  s.changed();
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
