// Prvek krovu nástroje Trám: volba v panelu, volba typu s výchozím prvkem a změna výchozího prvku v Editoru typů
// (docs/maketa-editor-typu-ostatni.md 2.4). Myší tak vznikne stejný trám jako příkazem beam.create s typem.
import type { BeamRole, Id } from '@bim-light/core';
import { beamDefaults } from './beam-defaults.ts';
import { beamPlaceDefaults } from './beam-place-defaults.ts';
import type { Session } from './session.ts';

function setRole(s: Session, r: BeamRole) {
  const d = beamDefaults(s);
  d.role = r;
  d.vAlign = null;
  beamPlaceDefaults(s).method = null;
}

/** Jiný prvek = jeho výchozí čára a metoda; nástroj se vytvoří znovu (rozpracovaný klik se zruší). */
export function pickBeamRole(s: Session, r: BeamRole) {
  setRole(s, r);
  s.setTool('beam');
}

/** Typ s výchozím prvkem krovu nastaví i prvek. */
export function pickBeamType(s: Session, typeId: Id) {
  const d = beamDefaults(s);
  d.typeId = typeId;
  const role = s.model.beamTypes[typeId]?.role;
  if (role && role !== d.role) pickBeamRole(s, role);
  else s.changed();
}

/** Typu se změnil výchozí prvek: kreslí-li se jím právě, nástroj ho převezme. */
export function adoptTypeRole(s: Session, typeId: Id) {
  const d = beamDefaults(s);
  const role = s.model.beamTypes[typeId]?.role;
  if (d.typeId !== typeId || !role || role === d.role) return;
  setRole(s, role);
  if (s.tool.id === 'beam') s.setTool('beam');
}
