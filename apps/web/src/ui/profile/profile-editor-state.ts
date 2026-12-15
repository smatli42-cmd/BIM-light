// Stav okna Profily (atyp A3a, navrh-atyp-nabytek-2 3.2): otevřené okno a vybraný profil knihovny. Model mění
// jen příkazy profile.* (jeden krok Zpět); stav okna je mimo model, jeden na session.
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export interface ProfileEditorState {
  profileId: Id | null;
}

const opened = new WeakMap<Session, ProfileEditorState>();

/** Otevře okno Profily (s vybraným profilem, jinak prvním v knihovně). */
export function openProfileEditor(s: Session, profileId: Id | null = null) {
  opened.set(s, { profileId: profileId ?? Object.keys(s.model.profiles)[0] ?? null });
  s.changed();
}

export function closeProfileEditor(s: Session) {
  opened.delete(s);
  s.changed();
}

/** Otevřené okno; vybraný profil, který už v knihovně není, se nahradí prvním. */
export function profileEditor(s: Session): ProfileEditorState | null {
  const st = opened.get(s);
  if (st && st.profileId && !s.model.profiles[st.profileId])
    st.profileId = Object.keys(s.model.profiles)[0] ?? null;
  return st ?? null;
}

export function selectProfile(s: Session, profileId: Id | null) {
  const st = opened.get(s);
  if (!st) return;
  st.profileId = profileId;
  s.changed();
}

/** Spustí příkaz, který vytvoří profil, a vybere nový profil v okně. */
export function createProfile(s: Session, name: string, params: Record<string, unknown>) {
  const r = s.run(name, params);
  const id = r.ok ? r.created?.[0] : undefined;
  if (id) selectProfile(s, id);
}
