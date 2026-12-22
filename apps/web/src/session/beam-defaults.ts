// Výchozí nastavení nového trámu (nástroj Trám, S4a; jako Archicad Beam / Revit Structural Framing):
// role, typ (průřez; „podle role“ = výchozí průřez role), výška začátku a konce nad podlažím (základ 12),
// natočení a zarovnání osy. Stav rozhraní mimo model, jeden na session.
import {
  defaultBeamTypeId,
  DEFAULT_V_ALIGN,
  type BeamHAlign,
  type BeamPoint,
  type BeamRole,
  type BeamVAlign,
  type Id,
  type Vec2,
} from '@bim-light/core';
import type { Session } from './session.ts';

export interface BeamDefaults {
  role: BeamRole;
  /** Typ trámu; '' = výchozí průřez role (krokev 80/160, vaznice 160/200…). */
  typeId: Id;
  /** Výška začátku a konce osy nad podlažím (mm) – kreslení v půdorysu. */
  startZ: number;
  endZ: number;
  rotation: number;
  /** Zarovnání osy svisle; null = podle role (krokev spodní líc, vaznice horní, sloupek střed…). */
  vAlign: BeamVAlign | null;
  hAlign: BeamHAlign;
}

const states = new WeakMap<Session, BeamDefaults>();

export function beamDefaults(s: Session): BeamDefaults {
  let d = states.get(s);
  if (!d) {
    d = {
      role: 'rafter',
      typeId: '',
      startZ: 2600,
      endZ: 2600,
      rotation: 0,
      vAlign: null,
      hAlign: 'center',
    };
    states.set(s, d);
  }
  if (d.typeId && !s.model.beamTypes[d.typeId]) d.typeId = '';
  return d;
}

/** Typ, který nový trám dostane (zvolený, nebo výchozí průřez role). */
export const beamTypeOfDefaults = (s: Session): Id => {
  const d = beamDefaults(s);
  return d.typeId || defaultBeamTypeId(s.model, d.role);
};

/** Zarovnání osy, se kterým se kreslí (zvolené, nebo výchozí role). */
export const effectiveVAlign = (s: Session): BeamVAlign => {
  const d = beamDefaults(s);
  return d.vAlign ?? DEFAULT_V_ALIGN[d.role];
};

const CYCLE: readonly BeamVAlign[] = ['bottom', 'center', 'top'];

/** Mezerník při kreslení: spodní líc → osa → horní líc → spodní líc. */
export function cycleVAlign(s: Session) {
  const d = beamDefaults(s);
  d.vAlign = CYCLE[(CYCLE.indexOf(effectiveVAlign(s)) + 1) % CYCLE.length] as BeamVAlign;
  s.changed();
}

export const V_ALIGN_SHORT: Readonly<Record<BeamVAlign, string>> = {
  bottom: 'spodní líc',
  center: 'osa',
  top: 'horní líc',
};

/** Parametry beam.create z bodů osy (z nad podlažím); `underRoof` = vaznice pod krokvemi této střechy. */
export function beamCreateParams(
  s: Session,
  start: BeamPoint,
  end: BeamPoint,
  storeyId = s.storeyId,
  underRoof?: string,
) {
  const d = beamDefaults(s);
  return {
    storeyId,
    typeId: beamTypeOfDefaults(s),
    role: d.role,
    start,
    end,
    rotation: d.rotation,
    vAlign: effectiveVAlign(s),
    hAlign: d.hAlign,
    status: s.options.newStatus,
    // Konce na líci / ose jiného trámu nebo desky se k němu připojí (K3, automatické spoje).
    autoJoin: true,
    ...(underRoof && { underRoof }),
  };
}

/** Body osy z kliků v půdorysu s výškami z nastavení. */
export const planBeamPoints = (s: Session, a: Vec2, b: Vec2): [BeamPoint, BeamPoint] => {
  const d = beamDefaults(s);
  return [
    { x: a.x, y: a.y, z: d.startZ },
    { x: b.x, y: b.y, z: d.endZ },
  ];
};
