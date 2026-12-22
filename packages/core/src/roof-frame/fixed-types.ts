// Typy trámů krovu, které v projektu nemusí být: průřez pásků, vzpěr a vazného trámu nemá v nastavení pole a typ
// z nastavení mohl zaniknout. Náhrada se určí před výpočtem, aby geometrie i trám měly stejný průřez.
import { DEFAULT_BEAM_TYPE } from '../beam/library.ts';
import { defaultBeamTypeId } from '../beam/type-defaults.ts';
import type { Beam, BeamRole } from '../beam/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { RoofFrameSettings } from './types.ts';
import { trussSettings } from './truss-settings.ts';

export type FixedRole = 'brace' | 'strut' | 'collarBeam';

/** Typ, který tento prvek krovu na střeše už má (po náhradě smazaného typu) a není zamčený ručně. */
function typeInFrame(m: Model, roofId: Id, role: BeamRole): Id | undefined {
  const own = new Set(Object.values(m.roofFrames ?? {}).flatMap((f) => (f.roofId === roofId ? [f.id] : [])));
  if (!own.size) return undefined;
  const beam = Object.values(m.elements).find(
    (e): e is Beam =>
      e.category === 'beam' &&
      e.role === role &&
      !!e.generator &&
      !e.generator.locked &&
      own.has(e.generator.generatorId) &&
      !!m.beamTypes[e.typeId],
  );
  return beam?.typeId;
}

export function fixedTypes(m: Model, roofId: Id): Readonly<Record<FixedRole, Id>> {
  const of = (role: FixedRole): Id =>
    m.beamTypes[DEFAULT_BEAM_TYPE[role]]
      ? DEFAULT_BEAM_TYPE[role]
      : (typeInFrame(m, roofId, role) ?? defaultBeamTypeId(m, role));
  return { brace: of('brace'), strut: of('strut'), collarBeam: of('collarBeam') };
}

/** Nastavení, ve kterém každý typ existuje. */
export function knownSettings(m: Model, s: RoofFrameSettings): RoofFrameSettings {
  const known = (id: Id, role: BeamRole): Id => (m.beamTypes[id] ? id : defaultBeamTypeId(m, role));
  return {
    ...s,
    rafterTypeId: known(s.rafterTypeId, 'rafter'),
    collarTypeId: known(s.collarTypeId, 'collar'),
    purlinTypeId: known(s.purlinTypeId, 'purlin'),
    wallplateTypeId: known(s.wallplateTypeId, 'wallplate'),
    hipTypeId: known(s.hipTypeId, 'hip'),
    postTypeId: known(trussSettings(s).postTypeId, 'post'),
  };
}
