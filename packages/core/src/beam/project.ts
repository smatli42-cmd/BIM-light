// Trámy v projektu (S4a): typy trámů z knihovny, materiál dřevo C24 a jeho šrafa, grafika kategorie a
// modelová vrstva Krov. Nový projekt i migrace 46 → 47 (stabilní id – opakovaná migrace dá stejný výsledek).
import { withHatchesFor } from '../hatch/project.ts';
import type { Material } from '../material/types.ts';
import type { DisplaySettings } from '../style/types.ts';
import { CATEGORY_GRAPHICS } from '../style/presets/defaults.ts';
import { BEAMS_SCHEDULE } from '../schedule/defaults.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { BEAM_TYPE_LIBRARY, TIMBER_C24 } from './library.ts';
import type { BeamType } from './types.ts';

type Obj = Record<string, unknown>;

/** Modelová vrstva krovu (pevné id jako Řezy a pohledy – nová vrstva neposune id ostatních položek). */
export const BEAM_LAYER = { id: 'layer-krov', name: 'Krov' } as const;

/** Grafika kategorie Trámy (patro 1) a vrstva Krov (ve všech kombinacích viditelná – chybějící stav). */
export function withBeamDisplay(d: DisplaySettings): DisplaySettings {
  const withGraphics = d.categoryGraphics.beam
    ? d
    : { ...d, categoryGraphics: { ...d.categoryGraphics, beam: CATEGORY_GRAPHICS.beam ?? {} } };
  if (Object.values(withGraphics.layers).some((l) => l.categories.includes('beam'))) return withGraphics;
  const layer = { ...BEAM_LAYER, kind: 'category' as const, categories: ['beam' as const] };
  return { ...withGraphics, layers: { ...withGraphics.layers, [layer.id]: layer } };
}

function withBeamSchedule<T extends Obj>(data: T): T {
  const schedules = (data['schedules'] ?? {}) as Record<string, ScheduleDef>;
  if (schedules[BEAMS_SCHEDULE.id]) return data;
  return { ...data, schedules: { ...schedules, [BEAMS_SCHEDULE.id]: BEAMS_SCHEDULE } };
}

/** Doplní typy trámů, materiál C24, šrafu a výkaz trámů (co projekt má, zůstane). */
export function withBeamLibrary<T extends Obj>(input: T): T {
  const data = withBeamSchedule(input);
  if (data['beamTypes']) return data;
  const materials = (data['materials'] ?? {}) as Record<string, Material>;
  const types: Record<string, BeamType> = Object.fromEntries(BEAM_TYPE_LIBRARY.map((t) => [t.id, t]));
  const display = data['display'] as DisplaySettings | undefined;
  return {
    ...data,
    materials: { ...materials, [TIMBER_C24.id]: materials[TIMBER_C24.id] ?? TIMBER_C24 },
    beamTypes: types,
    ...(display ? { display: withBeamDisplay(withHatchesFor(display, [TIMBER_C24])) } : {}),
  };
}

export const projectV46toV47 = (data: Obj): Obj => withBeamLibrary(data);
