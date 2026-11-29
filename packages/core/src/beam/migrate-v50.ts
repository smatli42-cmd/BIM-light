// Migrace projektu 50 → 51 (K3 – knihovna profilů): typ trámu dostane tvar průřezu; stávající typy = plný
// obdélník (řezivo). Do projektu přibude ocel S235 se šrafou „ocel v řezu“ a vzorové ocelové profily
// (IPE, jekl, U, L). Co projekt už má, zůstane (opakovaná migrace dá stejný výsledek).
import { withHatchesFor } from '../hatch/project.ts';
import type { Material } from '../material/types.ts';
import type { DisplaySettings } from '../style/types.ts';
import { STEEL_S235, STEEL_TYPE_LIBRARY } from './library-steel.ts';
import type { BeamType } from './types.ts';

type Obj = Record<string, unknown>;

/** Doplní ocel, její šrafu a ocelové profily (nový projekt i migrace). */
export function withSteelLibrary<T extends Obj>(data: T): T {
  const types = (data['beamTypes'] ?? {}) as Record<string, BeamType>;
  const materials = (data['materials'] ?? {}) as Record<string, Material>;
  const display = data['display'] as DisplaySettings | undefined;
  const steel = Object.fromEntries(STEEL_TYPE_LIBRARY.map((t) => [t.id, types[t.id] ?? t]));
  return {
    ...data,
    materials: { ...materials, [STEEL_S235.id]: materials[STEEL_S235.id] ?? STEEL_S235 },
    beamTypes: { ...types, ...steel },
    ...(display ? { display: withHatchesFor(display, [STEEL_S235]) } : {}),
  };
}

export function projectV50toV51(data: Obj): Obj {
  const types = (data['beamTypes'] ?? {}) as Record<string, Obj>;
  const withProfile = Object.fromEntries(
    Object.entries(types).map(([k, t]) => [k, t['profile'] ? t : { ...t, profile: { kind: 'rect' } }]),
  );
  return data['beamTypes'] ? withSteelLibrary({ ...data, beamTypes: withProfile }) : { ...data };
}
