// Čalounění v editoru sestavy (docs/STAV-nabytek-menu.md, E2; pokyn uživatele 2026-12-26: „je to stejné jako u pracovní
// desky“): vybraný panel, sedák nebo opěrák a nástroj v ruce. Sedák mezi skříněmi patří sestavě, ve které jsou obě.
import {
  assemblyOfMember,
  faceHostIds,
  faceOf,
  betweenOf,
  itemPickId,
  itemsOfAssembly,
  orderedMembers,
  pickedItem,
  type Cabinet,
  type FurnitureAssembly,
  type Id,
  type Item,
} from '@bim-light/core';
import { assemblyPick, clearAssemblyPicks, openAssemblyEditor } from './assembly-editor.ts';
import { setSoftRef, softRefOf } from './assembly-soft-ref.ts';
import { pickBoard, pickedBoardsOf } from './cabinet-board.ts';
import { placeToolOf } from './item-place-tool.ts';
import { openCabinetEditor } from './section-windows.ts';
import type { Session } from './session.ts';

/** Kus, u kterého se čalounění zakládá: vybraný, jinak ten s rozdělanou prací, jinak první v řadě. */
export function softPiece(s: Session, a: FurnitureAssembly): Cabinet | null {
  const own = (id: Id | null | undefined) =>
    id && a.memberIds.includes(id) ? (s.model.cabinets[id] ?? null) : null;
  return own(assemblyPick(a.id)) ?? own(softRefOf(a.id)) ?? orderedMembers(s.model, a)[0] ?? null;
}

/** Vybraný panel, sedák, opěrák nebo díl; výběr kusu má přednost. */
export function softItem(s: Session, a: FurnitureAssembly): Item | null {
  const ref = assemblyPick(a.id) ? undefined : softRefOf(a.id);
  return ref ? pickedItem(s.model, pickedBoardsOf(ref)[0]) : null;
}

export const softTool = (s: Session, a: FurnitureAssembly) => {
  const c = softPiece(s, a);
  return c && placeToolOf(c.id);
};

/** Kus si vezme rozdělanou práci: výběr kusů se zruší, nástroj a panel zůstanou. */
export function holdSoft(a: FurnitureAssembly, cabinetId: Id) {
  clearAssemblyPicks(a.id);
  setSoftRef(a.id, cabinetId);
}

/** Vybere panel v editoru sestavy. */
export function pickSoft(s: Session, a: FurnitureAssembly, it: Item) {
  const host = hostOf(it);
  const ref = host && a.memberIds.includes(host) ? host : softPiece(s, a)?.id;
  if (!ref) return;
  holdSoft(a, ref);
  pickBoard(s, ref, itemPickId(s.model, it));
}

/** Kus, na kterém panel drží; u panelu mezi skříněmi první z nich. */
function hostOf(it: Item): Id | null {
  const face = faceOf(it);
  return (face ? faceHostIds(face.host).cabinet : betweenOf(it)?.cabinets.find((id) => !!id)) ?? null;
}

/** Sestava, ve které jsou obě skříně kolem mezery; null = nejsou v jedné. */
export function gapAssembly(s: Session, cabinets: readonly (Id | null)[]): FurnitureAssembly | null {
  const [a, b] = cabinets.map((id) => (id ? assemblyOfMember(s.model, id) : null));
  return a && a.id === b?.id ? a : null;
}

/**
 * Spojí skříně kolem mezery do jedné sestavy: volné založí novou, volná se přidá k sestavě druhé, dvě sestavy se
 * sloučí (stejné příkazy jako v editoru sestavy). null = příkaz odmítl a řekl proč.
 */
export function joinGap(s: Session, [p, q]: readonly [Id, Id]): FurnitureAssembly | null {
  const [a, b] = [assemblyOfMember(s.model, p), assemblyOfMember(s.model, q)];
  if (a && a.id === b?.id) return a;
  const one = a ?? b;
  const r =
    a && b
      ? s.run('assembly.create', { memberIds: [a.id, b.id] })
      : one
        ? s.run('assembly.addMember', { assemblyId: one.id, memberIds: [a ? q : p] })
        : s.run('assembly.create', { memberIds: [p, q] });
  return r.ok ? assemblyOfMember(s.model, p) : null;
}

/** Pracovní deska, na které panel drží (z AI). */
const worktopOf = (s: Session, it: Item) => {
  const h = faceOf(it)?.host;
  return h && 'worktop' in h ? s.model.worktops[h.worktop] : undefined;
};

/** Sestava, které panel patří. */
const ownerOf = (s: Session, it: Item): FurnitureAssembly | null =>
  Object.values(s.model.furnitureAssemblies).find((a) =>
    itemsOfAssembly(s.model, a).some((x) => x.id === it.id),
  ) ?? null;

/** Potřebuje panel nejdřív spojit skříně, mezi kterými nebo na jejichž desce drží? */
export const needsJoin = (s: Session, it: Item): boolean => {
  const b = betweenOf(it);
  if (b) return !!b.cabinets[0] && !!b.cabinets[1] && !gapAssembly(s, b.cabinets);
  return !!worktopOf(s, it) && !ownerOf(s, it);
};

/** Sestava panelu na pracovní desce; deska mimo sestavu ji založí ze svých skříněk (jako WorktopEditLink.tsx). */
function worktopAssembly(s: Session, it: Item): FurnitureAssembly | null {
  const w = worktopOf(s, it);
  const own = w && ownerOf(s, it);
  if (!w || own) return own ?? null;
  if (!w.cabinetIds.length) s.toast('Deska nemá skříňky – sestavu z ní nejde založit.', 'bad');
  else s.run('assembly.create', { memberIds: w.cabinetIds });
  return ownerOf(s, it);
}

/** „Upravit v editoru“ z projektu: editor kusu, na kterém panel drží; mezi skříněmi editor jejich sestavy. */
export function editFurniturePart(s: Session, it: Item) {
  const host = hostOf(it);
  const between = betweenOf(it);
  const [p, q] = between?.cabinets ?? [];
  const c = host ? s.model.cabinets[host] : undefined;
  const joined = p && q ? joinGap(s, [p, q]) : null;
  if (p && q && !joined) return;
  const a =
    joined ??
    worktopAssembly(s, it) ??
    (c?.shared ? (s.model.furnitureAssemblies[c.shared.assemblyId] ?? null) : null);
  if (a) {
    openAssemblyEditor(s, a.id);
    return pickSoft(s, a, it);
  }
  if (!host) return;
  openCabinetEditor(s, host);
  pickBoard(s, host, itemPickId(s.model, it));
}
