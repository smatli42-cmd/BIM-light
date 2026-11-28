// Výchozí nastavení nového trámu (nástroj Trám, S4a; jako Archicad Beam / Revit Structural Framing):
// role, typ (průřez; „podle role“ = výchozí průřez role), výška začátku a konce nad podlažím (základ 12),
// natočení a zarovnání osy. Stav rozhraní mimo model, jeden na session.
import {
  DEFAULT_BEAM_TYPE,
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
  vAlign: BeamVAlign;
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
      vAlign: 'center',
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
  return d.typeId || DEFAULT_BEAM_TYPE[d.role];
};

/** Parametry beam.create z bodů osy (z nad podlažím). */
export function beamCreateParams(s: Session, start: BeamPoint, end: BeamPoint, storeyId = s.storeyId) {
  const d = beamDefaults(s);
  return {
    storeyId,
    typeId: beamTypeOfDefaults(s),
    role: d.role,
    start,
    end,
    rotation: d.rotation,
    vAlign: d.vAlign,
    hAlign: d.hAlign,
    status: s.options.newStatus,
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
