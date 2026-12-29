// Navázaný přepočet krovu po každém příkazu (S4b, základ 16; jako vázané desky): změní-li se střecha,
// její skladba, typy trámů, výška podlaží nebo stěny (konec pozednice u štítu), generátor přepočítá své odemčené trámy. Smazaný trám
// z generátoru si generátor zapamatuje (nevytvoří ho znovu); smazaná střecha zruší generátor
// i jeho odemčené trámy, zamčené zůstanou jako ruční.
import type { Beam } from '../beam/types.ts';
import type { IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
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

/** Změněné stěny (stav před příkazem i po něm). */
function changedWalls(before: Model, after: Model): Wall[] {
  const types = before.wallTypes !== after.wallTypes;
  if (!types && before.elements === after.elements) return [];
  const of = (a: Model, b: Model) =>
    allWalls(a).filter((w) => b.elements[w.id] !== w || a.wallTypes[w.typeId] !== b.wallTypes[w.typeId]);
  return [...of(before, after), ...of(after, before)];
}

/** Jak daleko od konce pozednice může stěna být, aby ho zastavila (tloušťka zdi s rezervou, mm). */
const NEAR = 1500;

/**
 * Mění některá ze stěn konec pozednice? Ta končí o vnitřní líc štítu (wall-roof/plate-ends.ts). Ostatní stěny
 * krov nepřepočítají – tažení příčky by jinak při každém pohybu myši počítalo celý krov.
 */
function touchPlates(m: Model, f: RoofFrame, walls: readonly Wall[]): boolean {
  if (!walls.length || !f.settings.wallplates) return false;
  const ends = frameBeams(m, f.id).flatMap((b) => (b.role === 'wallplate' ? [b.start, b.end] : []));
  return walls.some(({ path }) => {
    if (path.kind !== 'line') return false;
    const { start: a, end: b } = path;
    const [x0, x1, y0, y1] = [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.y, b.y), Math.max(a.y, b.y)];
    return ends.some((p) => p.x > x0 - NEAR && p.x < x1 + NEAR && p.y > y0 - NEAR && p.y < y1 + NEAR);
  });
}

export function followRoofFrames(before: Model, after: Model, newId: IdGenerator): Model {
  const frames = Object.values(after.roofFrames ?? {});
  if (!frames.length) return after;
  const shared = SHARED.some((k) => before[k] !== after[k]);
  if (!shared && before.elements === after.elements && before.roofFrames === after.roofFrames) return after;
  const walls = changedWalls(before, after);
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
    // Krov, který založil vikýř při tomto příkazu, trámy ještě nemá (zkušební stavby 3-6).
    const empty = !before.roofFrames[f.id] && !frameBeams(m, f.id).length;
    if (roofChanged || shared || empty || touchPlates(m, f, walls)) m = generateFrame(m, frame, newId);
  }
  return m;
}
