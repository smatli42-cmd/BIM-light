// Metody umístění prvků krovu (požadavek uživatele 2026-11-28, K3 2026-11-29): rovina zadání = okno, ve kterém
// se kreslí (půdorys / okno řezu, jako přesun a kopie K1). Každá metoda nese roviny, ve kterých jde; v okně, kde
// nejde, je v info boxu zašedlá s vysvětlením. Výchozí metoda podle role a okna: v půdorysu pozednice na zeď,
// sloupek bodem, pásek mezi sloupkem a vaznicí, párová kleština, výměna mezi krokvemi, krokev do střechy;
// v řezu vaznice a pozednice průřezem (kolmo k řezu), ostatní tažením v rovině řezu. Ve 3D okně (připomínka
// uživatele 2026-11-29) všechny metody klikem na existující prvky – pozednice na zeď, sloupek, pásek, párová
// kleština, výměna, krokev do střechy (bez „dva body“ a průřezu, ty potřebují přichytávání v rovině). Stav rozhraní mimo model.
import { BRACE_DEFAULTS, type BeamRole, type CrossPlace, type WallPlateAlign } from '@bim-light/core';
import { beamDefaults } from './beam-defaults.ts';
import { is3DFocused } from '../view3d/state.ts';
import { activeSectionId } from './section-windows.ts';
import type { Session } from './session.ts';

export type BeamMethod = 'line' | 'cross' | 'wall' | 'post' | 'brace' | 'collar' | 'trimmer' | 'rafter';
export type BeamPlane = 'plan' | 'section' | '3d';

interface MethodDef {
  readonly name: string;
  readonly planes: readonly BeamPlane[];
  /** Proč metoda v jiném okně nejde (popisek zašedlé volby). */
  readonly why: string;
}

export const BEAM_METHODS: Readonly<Record<BeamMethod, MethodDef>> = {
  line: {
    name: 'dva body (začátek, konec)',
    planes: ['plan', 'section'],
    why: 've 3D jen metody klikem na prvky (zeď, sloupek, pásek, kleština, výměna, krokev)',
  },
  cross: {
    name: 'průřez kliknutím (kolmo k řezu)',
    planes: ['section'],
    why: 'jen v okně řezu – v půdorysu se trám kreslí dvěma body',
  },
  wall: { name: 'na zeď (koruna zdi)', planes: ['plan', '3d'], why: 'v půdorysu nebo ve 3D – klik na zeď' },
  post: {
    name: 'sloupek bodem',
    planes: ['plan', '3d'],
    why: 'v půdorysu nebo ve 3D – v řezu se sloupek táhne od stropu k vaznici',
  },
  brace: { name: 'pásek mezi sloupkem a vaznicí', planes: ['plan', 'section', '3d'], why: '' },
  collar: {
    name: 'párová kleština mezi krokvemi',
    planes: ['plan', '3d'],
    why: 'jen v půdorysu – v řezu se kleštiny táhnou mezi krokvemi (dva body)',
  },
  trimmer: {
    name: 'výměna mezi krokvemi',
    planes: ['plan', '3d'],
    why: 'v půdorysu nebo ve 3D – klik na dvě sousední krokve',
  },
  rafter: {
    name: 'krokev klikem do střechy',
    planes: ['plan', '3d'],
    why: 'v půdorysu nebo ve 3D – klik do střechy',
  },
};
export const BEAM_METHOD_LIST = Object.keys(BEAM_METHODS) as BeamMethod[];
/** Zpětná kompatibilita: názvy metod. */
export const BEAM_METHOD_NAMES: Readonly<Record<BeamMethod, string>> = Object.fromEntries(
  BEAM_METHOD_LIST.map((m) => [m, BEAM_METHODS[m].name]),
) as Record<BeamMethod, string>;

const BY_ROLE: Readonly<Record<BeamPlane, Partial<Record<BeamRole, BeamMethod>>>> = {
  plan: {
    wallplate: 'wall',
    post: 'post',
    brace: 'brace',
    collar: 'collar',
    rafter: 'rafter',
    trimmer: 'trimmer',
  },
  section: { purlin: 'cross', wallplate: 'cross' },
  '3d': {
    wallplate: 'wall',
    post: 'post',
    brace: 'brace',
    collar: 'collar',
    trimmer: 'trimmer',
    rafter: 'rafter',
  },
};

export interface BeamPlaceDefaults {
  /** Zvolená metoda; null = podle role (a okna). */
  method: BeamMethod | null;
  wallAlign: WallPlateAlign;
  /** Vršek sloupku: výška (výška konce z info boxu) nebo připojit k prvku (druhý klik). */
  postTop: 'height' | 'element';
  braceAngle: number;
  /** Výška spodní hrany pásku na líci sloupku od podlahy (mm; pokyn uživatele 2026-11-30). */
  braceFootHeight: number;
  /** Vaznice: horní líc pod krokvemi (výška ze střechy, sleduje ji). */
  underRoof: boolean;
  /** Průřez v řezu: délka trámu kolmo k řezu a poloha vůči rovině řezu. */
  crossLength: number;
  crossPlace: CrossPlace;
}

const states = new WeakMap<Session, BeamPlaceDefaults>();

export function beamPlaceDefaults(s: Session): BeamPlaceDefaults {
  let d = states.get(s);
  if (!d) {
    d = {
      method: null,
      wallAlign: 'center',
      postTop: 'element',
      braceAngle: BRACE_DEFAULTS.angle,
      braceFootHeight: BRACE_DEFAULTS.footHeight,
      underRoof: true,
      crossLength: 4200,
      crossPlace: 'center',
    };
    states.set(s, d);
  }
  return d;
}

/** Rovina zadání = okno, ve kterém se pracuje (3D okno, řez v aktivním okně, jinak půdorys). */
export const beamPlane = (s: Session): BeamPlane =>
  is3DFocused(s) ? '3d' : activeSectionId(s) ? 'section' : 'plan';

/** Jde metoda v rovině? */
export const methodAllowed = (m: BeamMethod, plane: BeamPlane): boolean =>
  BEAM_METHODS[m].planes.includes(plane);

/** Výchozí metoda role v rovině. */
export const roleMethod = (role: BeamRole, plane: BeamPlane): BeamMethod => BY_ROLE[plane][role] ?? 'line';

/** Metoda, kterou nástroj Trám v rovině kreslí (zvolená, když v rovině jde; jinak podle role). */
export function beamMethod(s: Session, plane: BeamPlane = beamPlane(s)): BeamMethod {
  const chosen = beamPlaceDefaults(s).method;
  return chosen && methodAllowed(chosen, plane) ? chosen : roleMethod(beamDefaults(s).role, plane);
}
