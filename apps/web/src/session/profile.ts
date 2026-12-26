// Vstupy do profilu v Editoru 2D (ED5, akceptační list 6, 7): nový profil z Knihovny 2D a Upravit… u profilu
// (Knihovna 2D, šatní tyč). Kreslený se otevře v okně Editoru 2D; parametrický se nejdřív převede na kreslený
// (profile.toDrawn) – v okně ho pak jde upravit všemi nástroji. Model mění jen příkazy.
import type { Id } from '@bim-light/core';
import { openEditor2D } from './editor2d.ts';
import type { Session } from './session.ts';

/**
 * Otevře profil v okně Editoru 2D; false = profil neexistuje nebo převod selhal. `ready` běží těsně před otevřením:
 * sloučí přípravné kroky dřív, než si okno vezme značku pro Hotovo a Zahodit.
 */
export function editProfile(s: Session, profileId: Id, ready?: () => void): boolean {
  const p = s.model.profiles[profileId];
  if (!p) return false;
  if (p.shape.kind === 'drawn') {
    ready?.();
    return openEditor2D(s, p.shape.blockId);
  }
  const r = s.run('profile.toDrawn', { profileId });
  const blockId = r.ok ? r.created[0] : undefined;
  ready?.();
  return !!blockId && openEditor2D(s, blockId);
}

/** Nový profil (šablona, nebo prázdný kreslený); kreslený se rovnou otevře. Vrátí id profilu. */
export function newProfile(s: Session, template?: string): Id | null {
  const r = s.run('profile.create', template ? { template } : {});
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return null;
  if (s.model.profiles[id]?.shape.kind === 'drawn') editProfile(s, id);
  return id;
}
