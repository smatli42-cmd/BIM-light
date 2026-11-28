// Metody umístění prvků krovu v půdorysu (požadavek uživatele 2026-11-28): podle role nástroj Trám nabídne
// výchozí metodu – pozednice na zeď, sloupek bodem, pásek mezi sloupkem a vaznicí, párová kleština mezi
// krokvemi, krokev klikem do střechy, jinak dva body. Stav rozhraní mimo model, jeden na session.
import type { BeamRole, WallPlateAlign } from '@bim-light/core';
import { beamDefaults } from './beam-defaults.ts';
import type { Session } from './session.ts';

export type BeamMethod = 'line' | 'wall' | 'post' | 'brace' | 'collar' | 'rafter';

export const BEAM_METHOD_NAMES: Readonly<Record<BeamMethod, string>> = {
  line: 'dva body (začátek, konec)',
  wall: 'na zeď (koruna zdi)',
  post: 'sloupek bodem',
  brace: 'pásek mezi sloupkem a vaznicí',
  collar: 'párová kleština mezi krokvemi',
  rafter: 'krokev klikem do střechy',
};

const BY_ROLE: Partial<Record<BeamRole, BeamMethod>> = {
  wallplate: 'wall',
  post: 'post',
  brace: 'brace',
  collar: 'collar',
  rafter: 'rafter',
};

export interface BeamPlaceDefaults {
  /** Zvolená metoda; null = podle role. */
  method: BeamMethod | null;
  wallAlign: WallPlateAlign;
  /** Vršek sloupku: výška (výška konce z info boxu) nebo připojit k prvku (druhý klik). */
  postTop: 'height' | 'element';
  braceAngle: number;
  braceArm: number;
  /** Vaznice: horní líc pod krokvemi (výška ze střechy, sleduje ji). */
  underRoof: boolean;
}

const states = new WeakMap<Session, BeamPlaceDefaults>();

export function beamPlaceDefaults(s: Session): BeamPlaceDefaults {
  let d = states.get(s);
  if (!d) {
    d = {
      method: null,
      wallAlign: 'center',
      postTop: 'element',
      braceAngle: 45,
      braceArm: 800,
      underRoof: true,
    };
    states.set(s, d);
  }
  return d;
}

/** Metoda, kterou nástroj Trám právě kreslí. */
export const beamMethod = (s: Session): BeamMethod =>
  beamPlaceDefaults(s).method ?? BY_ROLE[beamDefaults(s).role] ?? 'line';
