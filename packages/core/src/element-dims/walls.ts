// Stěny podlaží pro dočasné kóty trámů a sloupků: líce bez čel – kóta trámu vede k líci stěny, ne ke konci příčky.
import { tessellate } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import type { Obstacle } from '../temp-dims/types.ts';
import { allWalls } from '../wall/queries.ts';
import { wallLine } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';

const storeyWalls = (m: Model, storeyId: Id) => allWalls(m).filter((w) => w.storeyId === storeyId);

function wallObstacle(m: Model, w: Wall): Obstacle {
  const edges = facingEdges(wallFootprint(m, w));
  // Obrys = líc, čelo, protilehlý líc, čelo; stěna z obrysu čela nerozlišuje.
  const first = w.outline ? -1 : tessellate(wallLine(m, w, (s) => s.faces.ref)).length - 1;
  return {
    target: { kind: 'wall', id: w.id },
    edges: first < 0 ? edges : edges.filter((_, i) => i !== first && i !== edges.length - 1),
    z: null,
  };
}

/** Líce stěn podlaží (bez čel). */
export const wallFaces = modelMemo(
  (storeyId: Id) => storeyId,
  (m, storeyId: Id): Obstacle[] => storeyWalls(m, storeyId).map((w) => wallObstacle(m, w)),
);

/** Stěny podlaží celým obrysem – sloupek jde měřit i k čelu příčky. */
export const wallOutlines = modelMemo(
  (storeyId: Id) => storeyId,
  (m, storeyId: Id): Obstacle[] =>
    storeyWalls(m, storeyId).map((w) => ({
      target: { kind: 'wall', id: w.id },
      edges: facingEdges(wallFootprint(m, w)),
      z: null,
    })),
);
