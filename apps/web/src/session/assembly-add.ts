// Přidat kus do sestavy myší (A5c akceptační list 8): režim „+ Přidat kus“ – každý klik na atyp mimo sestavu
// ho přidá příkazem assembly.addMember (stejně jako AI), výběr pak drží celou sestavu; Esc režim ukončí.
import { assemblyOfPart, assemblyPickIds, type Id } from '@bim-light/core';
import { flag } from '../flags.ts';
import { openCabinetEditor } from './section-windows.ts';
import type { Session } from './session.ts';

const adding = new WeakMap<Session, Id>();

/** Sestava, do které se právě přidávají kusy; jinak null. */
export const addingTo = (s: Session): Id | null => adding.get(s) ?? null;

export function startAdding(s: Session, assemblyId: Id) {
  adding.set(s, assemblyId);
  s.toast('Klikni na atypy, které přidat do sestavy; Esc ukončí přidávání.');
  s.changed();
}

/** Ukončí režim; vrací true, když běžel (Esc ho pak spotřebuje). */
export function stopAdding(s: Session): boolean {
  if (!adding.delete(s)) return false;
  s.changed();
  return true;
}

/**
 * Po kliku v režimu přidávání: nově vybrané atypy mimo sestavu se přidají. Vrací id celé sestavy k výběru,
 * null = režim neběží.
 */
export function addPicked(s: Session, before: readonly Id[], now: readonly Id[]): Id[] | null {
  const id = addingTo(s);
  const a = id ? s.model.furnitureAssemblies[id] : undefined;
  if (!a) {
    stopAdding(s);
    return null;
  }
  const was = new Set(before);
  const free = now.filter((x) => !was.has(x) && s.model.cabinets[x] && !assemblyOfPart(s.model, x));
  if (free.length) s.run('assembly.addMember', { assemblyId: a.id, memberIds: free });
  const fresh = s.model.furnitureAssemblies[a.id];
  return fresh ? assemblyPickIds(s.model, fresh) : [];
}

/** Dvojklik na kus vybrané sestavy otevře editor toho kusu – člena i společného dílu (A5c bod 9). */
export function openPieceOnDouble(s: Session, id: Id | null): boolean {
  if (!id || !flag('spolecne-dily') || !s.model.cabinets[id] || !assemblyOfPart(s.model, id)) return false;
  openCabinetEditor(s, id);
  return true;
}
