// Nástroj Kóta v editoru skříně (připomínka uživatele 2026-12-11 / 4): řetězová kóta jako kóty v modelu –
// body se klikají za sebou s přichycením k rohům a hranám dílců; od druhého bodu nese kurzor kótovací čáru
// a klik mimo dílce (bez přichycení) nebo Enter ji usadí – i daleko mimo skříň; uloží se příkazem
// cabinet.addDim. Vybraná vlastní kóta (klik na číslo) jde smazat (Delete / koš). Jen stav rozhraní.
import {
  dimAnchorsFor,
  dimFromView,
  editorSnapRef,
  type EditorSnapHit,
  type CabinetDimView,
  type Id,
  type Vec2,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from './session.ts';

/** pts = body kresby pohledu, hints = dílec, ke kterému se bod přichytil (řídicí kóta A1a). */
let tool: { cabinetId: Id; view: CabinetDimView | null; pts: Vec2[]; hints: (string | null)[] } | null = null;
let picked: { cabinetId: Id; dimId: string } | null = null;

export const dimToolOn = (id: Id) => tool?.cabinetId === id;

/** Zapne / vypne nástroj Kóta. */
export function toggleDimTool(s: Session, id: Id) {
  tool = dimToolOn(id) ? null : { cabinetId: id, view: null, pts: [], hints: [] };
  s.changed();
}

/** Esc: zahodí rozdělanou kótu, podruhé nástroj vypne; vrací, jestli něco udělal. */
export function escapeDimTool(s: Session, id: Id): boolean {
  if (!tool || tool.cabinetId !== id) return false;
  tool = tool.pts.length ? { ...tool, pts: [], hints: [] } : null;
  s.changed();
  return true;
}

/** Body rozdělané kóty v pohledu (pro náhled). */
export const dimToolPoints = (id: Id, view: CabinetDimView): readonly Vec2[] =>
  tool?.cabinetId === id && tool.view === view ? tool.pts : [];

/** Přichycený bod pod kurzorem (souřadnice kresby pohledu) se značkou a hranou; null = bez přichycení. */
export function dimToolHit(s: Session, id: Id, view: CabinetDimView, w: Vec2, tol: number) {
  const c = s.model.cabinets?.[id];
  const hit: EditorSnapHit = c
    ? editorSnapRef(s.model, c, view, w, tol, flag('atyp-a1'))
    : { p: w, boardId: null };
  return hit.p.x === w.x && hit.p.y === w.y ? null : hit;
}

/** Bod pod kurzorem pro náhled: přichycený, jinak volný (od druhého bodu = poloha kótovací čáry). */
export function dimToolSnap(s: Session, id: Id, view: CabinetDimView, w: Vec2, tol: number): Vec2 {
  return dimToolHit(s, id, view, w, tol)?.p ?? w;
}

/** Uloží rozdělaný řetěz s kótovací čárou v bodě `o`; vrací, jestli bylo co uložit. */
export function dimToolFinish(s: Session, id: Id, o: Vec2 | null): boolean {
  const c = s.model.cabinets?.[id];
  if (!c || !tool || tool.cabinetId !== id || !tool.view || tool.pts.length < 2 || !o) return false;
  const { view, pts, hints } = tool;
  const dim = dimFromView(s.model, c, view, pts, o);
  // Řídicí kóta (A1a): body u hran dílců se k nim přichytí odkazem.
  const anchors = flag('atyp-a1') ? { anchors: dimAnchorsFor(c, view, dim.points, hints) } : {};
  // Rozdělaný řetěz zmizí jen po uložení; chybu (body bez rozdílu podél kóty) ukáže hláška.
  if (s.run('cabinet.addDim', { cabinetId: id, ...dim, ...anchors }).ok)
    tool = { ...tool, pts: [], hints: [] };
  return true;
}

/** Klik nástrojem: přichycený bod přidá do řetězu; od dvou bodů klik bez přichycení kótu usadí. */
export function dimToolClick(s: Session, id: Id, view: CabinetDimView, w: Vec2, tol: number) {
  if (!tool || tool.cabinetId !== id) return;
  const hit = dimToolHit(s, id, view, w, tol);
  const same = tool.view === view;
  const pts = same ? tool.pts : [];
  if (!hit && pts.length >= 2) return void dimToolFinish(s, id, w);
  const hints = [...(same ? tool.hints : []), hit?.boardId ?? null];
  tool = { ...tool, view, pts: [...pts, hit?.p ?? w], hints };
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
