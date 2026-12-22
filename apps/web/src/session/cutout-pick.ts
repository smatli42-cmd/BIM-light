// Vybraný výřez pracovní desky v půdorysu (připomínka uživatele 2026-12-13 / 2): klik do výřezu vybrané desky
// ho zvolí – ukážou se dočasné kóty od jeho hran k hranám desky. Jen stav rozhraní (neukládá se, nepatří do
// Zpět); platí, dokud je vybraná jen ta deska a výřez v ní je.
import {
  cutoutPolygon,
  isDerivedCutout,
  pointInPolygon,
  type Cutout,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Session } from './session.ts';

let picked: { readonly worktopId: string; readonly cutoutId: string } | null = null;

/** Zvolený výřez jediné vybrané desky (jinak null). */
export function pickedCutout(s: Session, m: Model = s.model): { worktopId: string; c: Cutout } | null {
  const id = s.selection.sole('worktopIds');
  const c =
    picked && id === picked.worktopId
      ? m.worktops?.[id]?.cutouts?.find((x) => x.id === picked?.cutoutId)
      : null;
  // Jiný výběr nebo smazaný výřez zvolení zruší (ať se po Zpět / novém výřezu se stejným id samo neobjeví).
  if (!c || !id) return ((picked = null), null);
  return { worktopId: id, c };
}

export function pickCutout(s: Session, worktopId: string, cutoutId: string | null) {
  picked = cutoutId ? { worktopId, cutoutId } : null;
  s.changed();
}

/** Ruční výřez jediné vybrané desky pod bodem (výřez předmětu se hýbe s předmětem). */
export function cutoutAt(s: Session, p: Vec2): { worktopId: string; c: Cutout } | null {
  const id = s.selection.sole('worktopIds');
  const cs = id ? (s.model.worktops?.[id]?.cutouts ?? []) : [];
  const c = cs.find((x) => !isDerivedCutout(x) && pointInPolygon(p, cutoutPolygon(x)));
  return id && c ? { worktopId: id, c } : null;
}

/** Výřez čekající na umístění kliknutím (Přidat výřez): deska a výchozí rozměr. */
export interface CutoutPlacing {
  readonly worktopId: string;
  readonly width: number;
  readonly depth: number;
  readonly radius: number;
}
let placing: CutoutPlacing | null = null;

export const cutoutPlacing = (): CutoutPlacing | null => placing;

/** Přidat výřez: zapne nástroj umisťování; klik do desky výřez položí (cutout.add). */
export function startCutoutPlacing(s: Session, p: CutoutPlacing) {
  placing = p;
  s.setTool('cutoutPlace');
}
