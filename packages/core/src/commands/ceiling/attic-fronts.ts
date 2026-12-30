// Předstěny podkroví (P10): skutečné předstěny Z4 před nízkými stěnami, vršek drží střecha. Nesou značku
// `front.attic`; předstěnu postavenou ručně podhled nemaže ani nemění.
import { atticShape } from '../../ceiling/attic-parts.ts';
import { solvedCeiling } from '../../ceiling/solve.ts';
import { lerp } from '../../ceiling/segments.ts';
import { faceLine } from '../../fixture/face-line.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { frontDepth, hostLine, isWallFront, type FrontWall } from '../../wall-front/place.ts';
import { findWall } from '../../wall/queries.ts';
import { dist } from '../../geometry/index.ts';
import { putElements } from '../../model/update.ts';
import type { CommandContext } from '../types.ts';
import { wallAttachRoof } from '../wall/attach-roof.ts';
import { wallDelete } from '../wall/connect.ts';
import { offFront, wallFrontCreate, wallFrontUpdate } from '../wall-front/wall-front.ts';

/** Předstěny pod šikminami podhledu. */
export function atticFronts(m: Model, ceilingId: Id): FrontWall[] {
  const s = solvedCeiling(m, ceilingId);
  if (!s) return [];
  const walls = atticShape(m, s).knees.flatMap((k) => {
    const w = k.front ? findWall(m, k.wallId) : undefined;
    return isWallFront(w) && w.front.attic ? [w] : [];
  });
  return [...new Set(walls)];
}

/** Hloubka předstěn (mm); null = žádné nejsou. */
export function frontsDepth(m: Model, ceilingId: Id): number | null {
  const [first] = atticFronts(m, ceilingId);
  return first ? frontDepth(m, first) : null;
}

/** Předstěny pryč, předměty z nich zpátky na stěnu za nimi. */
export function withoutFronts(m: Model, ceilingId: Id, ctx: CommandContext): Model {
  const list = atticFronts(m, ceilingId);
  if (!list.length) return m;
  const off = list.reduce((now, w) => {
    const line = hostLine(now, w.front, w.storeyId);
    return line ? offFront(now, w, line, { lo: Infinity, hi: -Infinity }, Infinity) : now;
  }, m);
  return wallDelete.run(off, { wallIds: list.map((w) => w.id) }, ctx).model;
}

interface Made {
  readonly model: Model;
  readonly created: readonly Id[];
  readonly notes: readonly string[];
}

/** Změní hloubku předstěn podkroví. */
export const deepened = (m: Model, ceilingId: Id, depth: number, ctx: CommandContext): Model =>
  atticFronts(m, ceilingId).reduce(
    (now, w) =>
      Math.abs(frontDepth(now, w) - depth) < 0.01
        ? now
        : wallFrontUpdate.run(now, { wallId: w.id, depth }, ctx).model,
    m,
  );

const marked = (m: Model, ids: readonly Id[]): Model =>
  putElements(
    m,
    ids.flatMap((id) => {
      const w = findWall(m, id);
      return isWallFront(w) ? [{ ...w, front: { ...w.front, attic: true as const } }] : [];
    }),
  );

/** Předstěna o hloubce `depth` u každé nízké stěny, která ji ještě nemá. */
export function withFronts(m: Model, ceilingId: Id, depth: number, ctx: CommandContext): Made {
  const s = solvedCeiling(m, ceilingId);
  const knees = s ? atticShape(m, s).knees.filter((k) => !k.front) : [];
  const created: Id[] = [];
  const notes: string[] = [];
  const done = new Set<string>();
  let model = m;
  for (const k of [...knees].sort((a, b) => dist(b.a, b.b) - dist(a.a, a.b))) {
    const key = `${k.wallId}|${k.side}`;
    if (done.has(key) || k.side === 'start' || k.side === 'end' || !faceLine(model, k.wallId, k.side))
      continue;
    done.add(key);
    const at = lerp(k.a, k.b, 0.5);
    try {
      const r = wallFrontCreate.run(model, { wallId: k.wallId, face: k.side, at, depth, height: null }, ctx);
      const ids = r.created ?? [];
      model = wallAttachRoof.run(r.model, { wallIds: [...ids], roofId: k.roofId }, ctx).model;
      created.push(...ids);
    } catch (e) {
      // Okno v nízké stěně nebo plná stěna: předstěna tu nebude, ostatní ano.
      notes.push(`Jedna nízká stěna zůstala bez předstěny. ${e instanceof Error ? e.message : ''}`.trim());
    }
  }
  if (!created.length && !atticFronts(model, ceilingId).length)
    notes.push(
      s && !atticShape(m, s).knees.length
        ? 'Předstěna tu nepřibyla: střecha sahá až k podlaze, nízká stěna tu není.'
        : 'Předstěna tu nepřibyla: nízké stěny ji už mají, nebo pro ni nemají místo.',
    );
  return { model: marked(model, created), created, notes };
}
