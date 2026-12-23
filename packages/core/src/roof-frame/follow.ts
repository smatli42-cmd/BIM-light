// Navázaný přepočet krovu po každém příkazu (S4b, základ 16; jako vázané desky): změní-li se střecha,
// její skladba, typy trámů, výška podlaží nebo stěny (konec pozednice u štítu), generátor přepočítá své odemčené trámy. Smazaný trám
// z generátoru si generátor zapamatuje (nevytvoří ho znovu); smazaná střecha zruší generátor
// i jeho odemčené trámy, zamčené zůstanou jako ruční.
import type { Beam } from '../beam/types.ts';
import type { IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putElements, omitIds } from '../model/update.ts';
import { deleteElements } from '../rules/delete.ts';
import { frameBeams, generateFrame } from './generate.ts';
import type { RoofFrame } from './types.ts';

// Otvory ve střeše (vikýř) mění výměny – přepočet i při změně otvorů.
const SHARED = ['roofTypes', 'compositions', 'beamTypes', 'storeys', 'slabOpenings'] as const;

/** Klíče trámů generátoru, které příkaz smazal (generátor sám se nezměnil). */
function deletedKeys(before: Model, after: Model, f: RoofFrame): string[] {
  if (before.roofFrames[f.id] !== f) return [];
  return frameBeams(before, f.id)
    .filter((b) => !after.elements[b.id] && b.generator?.key)
    .map((b) => b.generator?.key as string);
}

function dropFrame(m: Model, f: RoofFrame): Model {
  const beams = frameBeams(m, f.id);
  const loose = beams.filter((b) => !b.generator?.locked).map((b) => b.id);
  const manual = beams
    .filter((b) => b.generator?.locked)
    .map((b): Beam => {
      const { generator: _g, ...rest } = b;
      return rest;
    });
  const out = putElements(deleteElements(m, loose), manual);
  return { ...out, roofFrames: omitIds(out.roofFrames, [f.id]) };
}

/** Změnila se některá stěna? Pozednice končí o vnitřní líc štítu (wall-roof/plate-ends.ts). */
function wallsChanged(before: Model, after: Model): boolean {
  if (before.wallTypes !== after.wallTypes) return true;
  if (before.elements === after.elements) return false;
  const changed = (a: Model, b: Model) =>
    Object.values(a.elements).some((e) => e.category === 'wall' && b.elements[e.id] !== e);
  return changed(after, before) || changed(before, after);
}

export function followRoofFrames(before: Model, after: Model, newId: IdGenerator): Model {
  const frames = Object.values(after.roofFrames ?? {});
  if (!frames.length) return after;
  const shared = SHARED.some((k) => before[k] !== after[k]);
  if (!shared && before.elements === after.elements && before.roofFrames === after.roofFrames) return after;
  const walls = wallsChanged(before, after);
  let m = after;
  for (const f of frames) {
    if (!after.elements[f.roofId]) {
      m = dropFrame(m, f);
      continue;
    }
    const lost = deletedKeys(before, after, f);
    const frame = lost.length ? { ...f, removed: [...new Set([...f.removed, ...lost])] } : f;
    if (frame !== f) m = { ...m, roofFrames: { ...m.roofFrames, [f.id]: frame } };
    const roofChanged = before.elements[f.roofId] !== after.elements[f.roofId];
    if (roofChanged || shared || (walls && f.settings.wallplates)) m = generateFrame(m, frame, newId);
  }
  return m;
}
