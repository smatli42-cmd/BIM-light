// Kdo typ trámu drží: trámy, sloupky schodišť a nastavení krovů. Podle toho jde typ smazat, nahradit jiným a vyčistit
// (docs/maketa-editor-typu-ostatni.md, část 1).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import type { RoofFrame, RoofFrameSettings } from '../roof-frame/types.ts';
import { allBeams } from './queries.ts';
import type { Beam } from './types.ts';

const FRAME_KEYS = [
  'rafterTypeId',
  'collarTypeId',
  'purlinTypeId',
  'wallplateTypeId',
  'hipTypeId',
  'postTypeId',
] as const satisfies readonly (keyof RoofFrameSettings)[];

const frameHolds = (f: RoofFrame, id: Id) => FRAME_KEYS.some((k) => f.settings[k] === id);

export interface BeamTypeHolders {
  readonly beams: readonly Id[];
  /** Sloupky schodišť s profilem typu (počet). */
  readonly stairPosts: number;
  /** Krovy, které typ mají v nastavení. */
  readonly frames: readonly Id[];
}

export function beamTypeHolders(m: Model, typeId: Id): BeamTypeHolders {
  return {
    beams: allBeams(m).flatMap((b) => (b.typeId === typeId ? [b.id] : [])),
    stairPosts: Object.values(m.stairs ?? {}).reduce(
      (n, s) => n + s.supports.filter((x) => x.beamTypeId === typeId).length,
      0,
    ),
    frames: Object.values(m.roofFrames ?? {}).flatMap((f) => (frameHolds(f, typeId) ? [f.id] : [])),
  };
}

export const isBeamTypeHeld = (m: Model, typeId: Id): boolean => {
  const h = beamTypeHolders(m, typeId);
  return h.beams.length + h.stairPosts + h.frames.length > 0;
};

/** Trám přejde na jiný typ; trám z krovu se zamkne, aby ho přepočet krovu nevrátil (základ 16). */
export const retyped = (b: Beam, typeId: Id): Beam => ({
  ...b,
  typeId,
  ...(b.generator && { generator: { ...b.generator, locked: true } }),
});

/** Všechny trámy, sloupky schodišť a krovy typu `from` přejdou na `to`. */
export function replaceBeamType(m: Model, from: Id, to: Id): Model {
  const swap = (f: RoofFrame): RoofFrame => ({
    ...f,
    settings: {
      ...f.settings,
      ...Object.fromEntries(FRAME_KEYS.flatMap((k) => (f.settings[k] === from ? [[k, to]] : []))),
    },
  });
  const roofFrames = Object.fromEntries(
    Object.entries(m.roofFrames ?? {}).map(([id, f]) => [id, frameHolds(f, from) ? swap(f) : f]),
  );
  const stairs = Object.fromEntries(
    Object.entries(m.stairs ?? {}).map(([id, s]) => [
      id,
      s.supports.some((x) => x.beamTypeId === from)
        ? { ...s, supports: s.supports.map((x) => (x.beamTypeId === from ? { ...x, beamTypeId: to } : x)) }
        : s,
    ]),
  );
  // Trám krovu, jehož typ je v nastavení krovu, zůstane odemčený – krov ho s novým typem přepočítá sám.
  const beams = allBeams(m).flatMap((b) => {
    if (b.typeId !== from) return [];
    const frame = b.generator && m.roofFrames[b.generator.generatorId];
    return [frame && frameHolds(frame, from) ? { ...b, typeId: to } : retyped(b, to)];
  });
  return putElements({ ...m, roofFrames, stairs }, beams);
}
