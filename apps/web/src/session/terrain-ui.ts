// Stav rozhraní terénu (T1a): výběr terénu a otevřený průvodce. Terén není prvek podlaží, proto není v registru
// druhů výběru; vybraný zůstává, dokud se nezmění výběr prvků nebo nástroj.
import { flag } from '../flags.ts';
import type { TerrainWizard } from '../ui/terrain/wizard.ts';
import type { Session } from './session.ts';

interface TerrainUi {
  wizard: TerrainWizard | null;
  /** Verze výběru, při které byl terén vybraný; null = není. */
  selectedAt: number | null;
}

const states = new WeakMap<Session, TerrainUi>();

export function terrainUi(s: Session): TerrainUi {
  let st = states.get(s);
  if (!st) states.set(s, (st = { wizard: null, selectedAt: null }));
  return st;
}

export const terrainSelected = (s: Session): boolean =>
  flag('teren') &&
  !!s.model.site?.terrain &&
  s.tool.id === 'select' &&
  s.selection.empty &&
  terrainUi(s).selectedAt === s.selection.version;

export function selectTerrain(s: Session) {
  if (!flag('teren')) return;
  if (s.tool.id !== 'select') s.setTool('select');
  s.selection.clear();
  terrainUi(s).selectedAt = s.selection.version;
  s.changed();
}

export const clearTerrain = (s: Session) => void (terrainUi(s).selectedAt = null);

/** Klávesy s vybraným terénem: Del smaže pozemek jedním krokem Zpět, Esc výběr zruší. */
export function terrainKey(s: Session, key: string): boolean {
  const remove = key === 'Delete' || key === 'Backspace';
  if ((!remove && key !== 'Escape') || !terrainSelected(s)) return false;
  if (remove) s.run('terrain.delete', {});
  else {
    clearTerrain(s);
    s.changed();
  }
  return true;
}
