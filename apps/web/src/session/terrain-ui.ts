// Stav rozhraní terénu (T1a): výběr terénu a otevřený průvodce. Terén není prvek podlaží, proto není v registru
// druhů výběru; vybraný zůstává, dokud se nezmění výběr prvků nebo nástroj.
import { terrainLineAt, type Primitive, type Vec2 } from '@bim-light/core';
import type { SurveyWork } from '../ui/terrain/survey-work.ts';
import type { TerrainWizard } from '../ui/terrain/wizard.ts';
import type { Session } from './session.ts';

interface TerrainUi {
  wizard: TerrainWizard | null;
  /** Průvodce zaměřením; je-li otevřený, má přednost. */
  survey: SurveyWork | null;
  /** Verze výběru, při které byl terén vybraný; null = není. */
  selectedAt: number | null;
}

const states = new WeakMap<Session, TerrainUi>();

export function terrainUi(s: Session): TerrainUi {
  let st = states.get(s);
  if (!st) states.set(s, (st = { wizard: null, survey: null, selectedAt: null }));
  return st;
}

export const terrainSelected = (s: Session): boolean =>
  !!s.model.site?.terrain &&
  s.tool.id === 'select' &&
  s.selection.empty &&
  terrainUi(s).selectedAt === s.selection.version;

export function selectTerrain(s: Session) {
  if (s.tool.id !== 'select') s.setTool('select');
  s.selection.clear();
  terrainUi(s).selectedAt = s.selection.version;
  s.changed();
}

/** Tolerance kliku na vrstevnici a na čáru terénu (px). */
export const TERRAIN_PX = 5;

/** Klik do prázdna ve výkrese: na vrstevnici nebo na čáře terénu vybere terén. */
export function pickTerrain(s: Session, drawn: readonly Primitive[], p: Vec2, tol: number) {
  const t = s.model.site?.terrain;
  if (t && terrainLineAt(drawn, t.id, p, tol)) selectTerrain(s);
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
