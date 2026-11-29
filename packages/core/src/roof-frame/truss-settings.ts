// Nastavení plných vazeb generátoru krovu (stojatá stolice se dvěma vaznicemi; pokyn uživatele 2026-11-29).
// Pole jsou v uloženém nastavení nepovinná – starší krovy je nemají a plné vazby nevytvoří (bez migrace).
import { DEFAULT_BEAM_TYPE } from '../beam/library.ts';
import type { RoofFrameSettings } from './types.ts';

export interface TrussSettings {
  readonly trusses: boolean;
  readonly trussSpacing: number;
  /** Výška horního líce středových vaznic nad podlažím střechy (mm). */
  readonly purlinHeight: number;
  readonly postTypeId: string;
  readonly struts: boolean;
  readonly lowerCollars: boolean;
  /** Výška osy dolních kleštin nad podlažím (mm). */
  readonly lowerCollarHeight: number;
  readonly upperCollars: boolean;
  readonly collarBeam: boolean;
}

export const TRUSS_DEFAULTS: TrussSettings = {
  trusses: false,
  trussSpacing: 4000,
  purlinHeight: 3200,
  postTypeId: DEFAULT_BEAM_TYPE.post,
  struts: true,
  lowerCollars: true,
  lowerCollarHeight: 1200,
  upperCollars: true,
  collarBeam: true,
};

/** Nastavení plných vazeb s doplněnými výchozími hodnotami. */
export function trussSettings(s: RoofFrameSettings): TrussSettings {
  const o = s as Partial<TrussSettings>;
  const pick = <K extends keyof TrussSettings>(k: K): TrussSettings[K] => o[k] ?? TRUSS_DEFAULTS[k];
  return {
    trusses: pick('trusses'),
    trussSpacing: pick('trussSpacing'),
    purlinHeight: pick('purlinHeight'),
    postTypeId: pick('postTypeId'),
    struts: pick('struts'),
    lowerCollars: pick('lowerCollars'),
    lowerCollarHeight: pick('lowerCollarHeight'),
    upperCollars: pick('upperCollars'),
    collarBeam: pick('collarBeam'),
  };
}
