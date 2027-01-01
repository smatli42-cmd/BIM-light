// Příkaz: smazat uzel (katalog kreslení 5): dvě stěny stejného typu v jedné přímce, spojené
// v uzlu, se sloučí do jedné. Napojení na vzdálených koncích zůstanou; otvory obou stěn zůstanou na místě.
import { mergeWallUses } from '../../ceiling/wall-refs.ts';
import { mergeFaceCoverings } from '../../covering/merge-faces.ts';
import { cross, endPoint, tangentAt, type PathEnd } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { putElements, putRelations, removeElements, removeRelations } from '../../model/update.ts';
import type { WallConnection } from '../../relation/types.ts';
import { openingsOf } from '../../opening/geometry.ts';
import { offsetOn, rehostOpenings } from '../../opening/rehost.ts';
import { connectionsOf, endToType, sidesFor, typeToEnd } from '../../wall/queries.ts';
import type { Model } from '../../model/types.ts';
import { mergeDimensions, turnedAngles } from '../../wall/merge-dims.ts';
import { mergeHiddenLines } from '../../line-hide/rehost.ts';
import { mergeBlock, rehostToMerged } from '../../wall/merge-refs.ts';
import { variableAt } from '../../wall/taper.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { END_SCHEMA } from './shared.ts';

const other = (e: PathEnd): PathEnd => (e === 'start' ? 'end' : 'start');

/**
 * Lichoběžník sloučené stěny (STAV-steny-tvar): proměnná vrstva na koncích podle obou původních stěn
 * (na vzdáleném konci `a` a vzdáleném konci `b`); bez lichoběžníku u obou nic.
 */
function mergedTaper(model: Model, merged: Wall, a: Wall, aEnd: PathEnd, b: Wall, bFar: PathEnd): Wall {
  if (!a.taper && !b.taper) return merged;
  const keep = variableAt(model, a, aEnd === 'start' ? 1 : 0);
  const far = variableAt(model, b, bFar === 'start' ? 0 : 1);
  return { ...merged, taper: aEnd === 'end' ? { start: keep, end: far } : { start: far, end: keep } };
}

export const wallDeleteNode = defineCommand<{ wallId: Id; end: PathEnd }>({
  name: 'wall.deleteNode',
  label: 'Smazat uzel',
  description:
    'Sloučí dvě stěny stejného typu, které leží v jedné přímce a jsou spojené v uzlu, do jedné stěny. ' +
    'Otvory, elektro prvky, značka typu, výškové kóty, popis skladby i půdorysné kóty druhé stěny přejdou ' +
    'na sloučenou a kótovací čáry zůstanou na místě; úseky řetězové kóty se přes zaniklé čelo v uzlu spojí ' +
    'v jeden, kóta jen k tomuto čelu zanikne. Povrchy místností na obou stěnách zůstanou na místě (rozdílné jako díly dělení plochy). Stěny s různou výškou, stavem nebo polohou těla se nesloučí ' +
    '(hláška řekne proč).',
  group: 'Stěna',
  params: S.object({ wallId: S.id, end: END_SCHEMA }, ['wallId', 'end']),
  run(model, p) {
    const a = wallOf(model, p.wallId);
    const here = connectionsOf(model, a.id).filter((c) => sidesFor(c, a.id).own.at === endToType(p.end));
    const conn = here[0];
    const bEnd = conn && typeToEnd(sidesFor(conn, a.id).other.at);
    if (here.length !== 1 || !conn || !bEnd) return fail('invalid', 'Uzel nesdílí právě dvě stěny');
    const b = wallOf(model, sidesFor(conn, a.id).other.wallId);
    if (a.path.kind !== 'line' || b.path.kind !== 'line') fail('invalid', 'Slučovat jde jen přímé stěny');
    if (Math.abs(cross(tangentAt(a.path, 'start'), tangentAt(b.path, 'start'))) > 0.02)
      fail('invalid', 'Stěny nejsou v jedné přímce');
    if (a.typeId !== b.typeId) fail('invalid', 'Stěny mají různý typ');
    const sameDirection = bEnd !== p.end;
    const block = mergeBlock(model, a, b, sameDirection);
    if (block) fail('invalid', block);
    const far = endPoint(b.path, other(bEnd));
    const merged = mergedTaper(model, { ...a, path: { ...a.path, [p.end]: far } }, a, p.end, b, other(bEnd));
    const moved: WallConnection[] = connectionsOf(model, b.id)
      .filter((c) => c.id !== conn.id)
      .map((c) => {
        const which = c.relating.wallId === b.id ? 'relating' : 'related';
        // Druhý konec b je nový konec sloučené stěny; co drželo v uzlu, drží teď uprostřed ní.
        const at = c[which].at === endToType(other(bEnd)) ? endToType(p.end) : 'ATPATH';
        return { ...c, [which]: { wallId: a.id, at } };
      });
    const rehosted = openingsOf(model, b.id).map((o) => ({
      ...o,
      hostId: a.id,
      offset: offsetOn(o, b.path, merged.path),
    }));
    let m = rehostOpenings(removeRelations(model, [conn.id, ...moved.map((c) => c.id)]), rehosted);
    m = putRelations(putElements(removeElements(m, [b.id]), [merged]), moved);
    // Elektro, značka typu, výškové kóty a další odkazy na druhou stěnu přejdou na sloučenou (revize 09-2).
    m = rehostToMerged(model, m, b, merged, sameDirection);
    // Půdorysné kóty obou stěn: odkazy přejdou na sloučenou stěnu, čára zůstane na místě (revize 09-2).
    m = mergeDimensions(model, m, { a, aEnd: p.end, b, bEnd });
    // Povrchy místností na obou stěnách zůstanou na místě (NJ-1).
    const faces = mergeFaceCoverings(model, mergeWallUses(m, b.id, a.id, sameDirection), {
      keptId: a.id,
      lostId: b.id,
      end: p.end,
      sameDirection,
    });
    const notes = [...turnedAngles(model, m), ...faces.notes];
    return { model: mergeHiddenLines(faces.model, b.id, a.id), ...(notes.length && { notes }) };
  },
});
