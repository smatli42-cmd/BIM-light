// Nástroj Kóta v editoru sestavy (připomínka uživatele k A5d 3: „nejde vůbec aktivovat nástroj Kóta“). Jako
// Kóta v editoru skříně: klik na roh kusu nebo dílu, klik na druhý, třetí klik usadí kótovací čáru – uloží se
// příkazem assembly.addDim. Vybraná vlastní kóta (klik na číslo) jde smazat Delete, dvojklik přepíše číslo.
// Jen stav rozhraní; kóty, odkazy a posun dílu počítá jádro (furniture-assembly/user-dims.ts).
import { dimHorizontal, type AssemblyDimView, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from './session.ts';

let tool: { aId: Id; view: AssemblyDimView | null; pts: Vec2[] } | null = null;
let picked: { aId: Id; dimId: string } | null = null;

/** Text nápovědy spodní lišty při zapnutém nástroji. */
export function asmDimHint(aId: Id): string | null {
  if (!tool || tool.aId !== aId) return null;
  const n = tool.pts.length;
  if (n === 0) return 'Kóta: klik na hranu kusu nebo dílu v půdorysu či čele.';
  if (n === 1) return 'Kóta: klik na druhou hranu; Esc zruší.';
  return 'Kóta: klik usadí kótovací čáru; Esc zruší.';
}

export const asmDimToolOn = (aId: Id) => tool?.aId === aId;

/** Zapne / vypne nástroj Kóta. */
export function toggleAsmDimTool(s: Session, aId: Id) {
  tool = asmDimToolOn(aId) ? null : { aId, view: null, pts: [] };
  picked = null;
  s.changed();
}

/** Esc: zahodí rozdělanou kótu, podruhé nástroj vypne; vrací, jestli něco udělal. */
export function escapeAsmDimTool(s: Session, aId: Id): boolean {
  if (!tool || tool.aId !== aId) return false;
  tool = tool.pts.length ? { ...tool, pts: [] } : null;
  s.changed();
  return true;
}

/** Body rozdělané kóty v pohledu (pro náhled). */
export const asmDimPoints = (aId: Id, view: AssemblyDimView): readonly Vec2[] =>
  tool?.aId === aId && tool.view === view ? tool.pts : [];

/** Odsazení kótovací čáry od prvního bodu podle bodu `o` (mm pohledu). */
export function dimOffset(pts: readonly Vec2[], o: Vec2): number {
  const p = pts[0];
  if (!p) return 0;
  return Math.round(dimHorizontal(pts) ? o.y - p.y : o.x - p.x);
}

/** Klik nástrojem (bod `w` už přichycený plochou): dva body kóty, třetí klik usadí čáru a kótu uloží. */
export function asmDimClick(s: Session, aId: Id, view: AssemblyDimView, w: Vec2) {
  if (!tool || tool.aId !== aId) return;
  const pts = tool.view === view ? tool.pts : [];
  if (pts.length < 2) {
    tool = { ...tool, view, pts: [...pts, { x: Math.round(w.x), y: Math.round(w.y) }] };
    return s.changed();
  }
  const offset = dimOffset(pts, w);
  // Rozdělaná kóta zmizí jen po uložení; chybu (dva stejné body) ukáže hláška.
  if (s.run('assembly.addDim', { assemblyId: aId, view, points: pts, offset }).ok)
    tool = { ...tool, pts: [] };
}

/** Vybraná vlastní kóta sestavy (po Zpět, které ji odebralo, už žádná). */
export function pickedAsmDim(s: Session, aId: Id): string | null {
  if (picked?.aId !== aId) return null;
  const id = picked.dimId;
  return s.model.furnitureAssemblies[aId]?.dims?.some((d) => d.id === id) ? id : null;
}

export function pickAsmDim(s: Session, aId: Id, dimId: string | null) {
  if (!dimId && !picked) return;
  picked = dimId ? { aId, dimId } : null;
  s.changed();
}

/** Smaže vybranou kótu; vrací, jestli nějaká byla. */
export function deletePickedAsmDim(s: Session, aId: Id): boolean {
  const dimId = pickedAsmDim(s, aId);
  picked = null;
  return !!dimId && s.run('assembly.deleteDims', { assemblyId: aId, dimIds: [dimId] }).ok;
}

/** Zavření editoru sestavy: vypne nástroj i s rozdělanou kótou a zruší výběr kóty. */
export function resetAsmDimTool(aId: Id) {
  if (tool?.aId === aId) tool = null;
  if (picked?.aId === aId) picked = null;
}
