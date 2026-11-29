// Nástroj Trám ve 3D okně (připomínka uživatele 2026-11-29: „pásek je nejpohodlnější zadat ve 3D, není třeba
// dělat řez“): metody klikem na existující prvky – pásek (sloupek, vaznice; strana podle místa kliku na
// vaznici), párová kleština (dvě krokve, výška z info boxu), výměna (dvě krokve, místo prvního kliku). Pod
// kurzorem má přednost role, kterou krok čeká; Tab projde ostatní (tab-3d.ts). Stejné příkazy jako půdorys.
import type { Id } from '@bim-light/core';
import { beamMethod, BEAM_METHODS } from '../session/beam-place-defaults.ts';
import { MEMBER_METHODS, memberCommand, preferRoles, type PickedMember } from '../session/member-pick.ts';
import type { Session } from '../session/session.ts';
import type { Hit3D } from './pick-hits.ts';

const firsts = new WeakMap<Session, PickedMember>();

const STEP: Record<string, [string, string]> = {
  brace: ['Ve 3D klikni na sloupek.', 'Klikni na vaznici na straně, kam má pásek vést.'],
  collar: ['Ve 3D klikni na krokev.', 'Klikni na protější krokev – kleštiny ve výšce z info boxu.'],
  trimmer: ['Ve 3D klikni na krokev v místě výměny.', 'Klikni na sousední krokev.'],
};

/** Nápověda nástroje Trám, když se pracuje ve 3D okně. */
export function beam3DHint(s: Session): string {
  const m = beamMethod(s, '3d');
  const step = STEP[m];
  if (!step)
    return 'Ve 3D okně jde nástrojem Trám zadat pásek, párovou kleštinu a výměnu (Metoda v info boxu).';
  return `${step[firsts.has(s) ? 1 : 0]} Tab = další prvek pod kurzorem, Esc zruší.`;
}

/** Trámy pod kurzorem v pořadí přednosti kroku metody. */
export function beamCandidates3D(s: Session, hits: readonly Hit3D[]): Id[] {
  const ids = [...new Set(hits.map((h) => h.id))].filter((id) => s.model.elements[id]?.category === 'beam');
  return preferRoles(s.model, ids, beamMethod(s, '3d'), firsts.has(s));
}

/** Klik nástrojem Trám ve 3D; `tabbed` = kandidát zvolený Tabem. */
export function beam3DClick(s: Session, hits: readonly Hit3D[], tabbed: Id | null) {
  const m = beamMethod(s, '3d');
  if (!MEMBER_METHODS.includes(m))
    return s.toast(`Metoda „${BEAM_METHODS[m].name}“ ve 3D nejde – ${BEAM_METHODS[m].why}.`, 'bad');
  const id = tabbed ?? beamCandidates3D(s, hits)[0];
  const hit = hits.find((h) => h.id === id);
  if (!id || !hit) return s.toast('Klikni na trám.', 'bad');
  const at = { x: hit.point.x, y: hit.point.y };
  const first = firsts.get(s);
  if (!first) {
    firsts.set(s, { id, at });
    return s.selection.set([], [], [], [], [], [], [], [], [], [id]);
  }
  if (first.id === id) return s.toast('Klikni na druhý trám.', 'bad');
  firsts.delete(s);
  const cmd = memberCommand(s, m, first, { id, at });
  if (cmd) s.run(cmd.name, cmd.params);
}

/** Esc ve 3D: zruší první klik; false = nebylo co rušit. */
export function beam3DEscape(s: Session): boolean {
  return firsts.delete(s);
}
