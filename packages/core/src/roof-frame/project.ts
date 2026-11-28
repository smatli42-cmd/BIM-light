// Generátory krovu v projektu (S4b): prázdný seznam v novém projektu i migrace 47 → 48.
type Obj = Record<string, unknown>;

/** Doplní prázdný seznam generátorů krovu (co projekt má, zůstane). */
export const withRoofFrames = <T extends Obj>(data: T): T =>
  data['roofFrames'] ? data : { ...data, roofFrames: {} };

export const projectV47toV48 = (data: Obj): Obj => withRoofFrames(data);
