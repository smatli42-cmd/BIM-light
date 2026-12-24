// Příkazy: kopie, zrcadlení, pole (i radiální) a otočení s kopií (pravidla-interakce: Příkazy nad výběrem).
// Kopie si nese vzájemná napojení stěn. Vložení ze schránky je v paste.ts.
import {
  add,
  dot,
  mul,
  norm,
  rotate,
  rotatePath,
  sub,
  translatePath,
  type Path,
  type Vec2,
} from '../../geometry/index.ts';
import { cleanPoint } from '../../group/placement.ts';
import type { Id } from '../../ids/index.ts';
import { withMirroredFill, withTurnedTag } from '../../opening/mirror.ts';
import type { OpeningSpec } from '../../opening/spec.ts';
import { deleteElements } from '../../rules/delete.ts';
import type { Wall, WallSide } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import type { Model } from '../../model/types.ts';
import { dropFarRoofs } from './carried.ts';
import { connectionsWithin, instantiateWalls, specOf, type WallSpec } from './instantiate.ts';
import { withoutGenerators } from './paste-openings.ts';
import { WALL_IDS } from './shared.ts';

export type WallTransform =
  | { kind: 'translate'; vector: Vec2 }
  | { kind: 'rotate'; center: Vec2; angleDeg: number }
  | { kind: 'mirror'; a: Vec2; b: Vec2 };

const TRANSFORM_SCHEMA: JsonSchema = {
  oneOf: [
    S.object({ kind: S.enumOf(['translate'], 'posun'), vector: S.point }, ['kind', 'vector']),
    S.object({ kind: S.enumOf(['rotate'], 'otočení'), center: S.point, angleDeg: S.number('stupně') }, [
      'kind',
      'center',
      'angleDeg',
    ]),
    S.object({ kind: S.enumOf(['mirror'], 'zrcadlení podle osy a–b'), a: S.point, b: S.point }, [
      'kind',
      'a',
      'b',
    ]),
  ],
};

function mirrorPoint(p: Vec2, a: Vec2, d: Vec2): Vec2 {
  const v = sub(p, a);
  return add(a, sub(mul(d, 2 * dot(v, d)), v));
}

/** Konce bez šumu otáčení (RD-90). */
const tidy = (p: Path): Path => ({ ...p, start: cleanPoint(p.start), end: cleanPoint(p.end) });

/** Zrcadlení obrátí orientaci: oblouk mění směr a tloušťka přejde na druhou stranu. */
export function transformSpec(s: WallSpec, t: WallTransform): WallSpec {
  if (t.kind === 'translate') return { ...s, path: translatePath(s.path, t.vector) };
  const opened = (image: (v: Vec2) => Vec2, fill = (o: OpeningSpec) => o) =>
    s.openings && { openings: s.openings.map((o) => withTurnedTag(fill(o), image)) };
  if (t.kind === 'rotate') {
    const a = (t.angleDeg * Math.PI) / 180;
    const turn = opened((v) => rotate(v, { x: 0, y: 0 }, a));
    return { ...s, path: tidy(rotatePath(s.path, t.center, a)), ...turn };
  }
  const d = norm(sub(t.b, t.a));
  if (d.x === 0 && d.y === 0) fail('invalid', 'Osa zrcadlení má nulovou délku');
  const start = mirrorPoint(s.path.start, t.a, d);
  const end = mirrorPoint(s.path.end, t.a, d);
  const path: Path =
    s.path.kind === 'line' ? { kind: 'line', start, end } : { kind: 'arc', start, end, bulge: -s.path.bulge };
  const side: WallSide = s.side === 'left' ? 'right' : 'left';
  const openings = opened((v) => mirrorPoint(v, { x: 0, y: 0 }, d), withMirroredFill);
  return { ...s, path: tidy(path), side, ...openings };
}

/** Kopírovaný otvor nepatří vikýři originálu (přerušení nadezdívky by měl v modelu dvakrát, RD-97). */
const copySpecOf = (w: Wall, model: Model): WallSpec => withoutGenerators(specOf(w, model));

/**
 * Kopie stěn složenou transformací (řetěz zleva doprava: např. zrcadlení, otočení, posun) – skupiny prvků
 * (přenos obsahu do otočené / zrcadlené propojené instance). Vrací model a id kopií v pořadí stěn.
 */
export function copyWallsComposed(
  model: Model,
  wallIds: readonly Id[],
  chain: readonly WallTransform[],
  ctx: CommandContext,
): { model: Model; ids: Id[] } {
  const walls = wallIds.map((id) => wallOf(model, id));
  // Každá kopie patří podlaží svého originálu (výběr přes víc podlaží, RD-75).
  const storeyIds = walls.length ? walls.map((w) => w.storeyId) : fail('invalid', 'Nic není vybráno');
  const specs = walls.map((w) => chain.reduce((s, t) => transformSpec(s, t), copySpecOf(w, model)));
  return instantiateWalls(model, storeyIds, specs, connectionsWithin(model, [...wallIds]), ctx);
}

export interface CopyParams {
  wallIds: Id[];
  transforms: WallTransform[];
  /** Původní stěny smazat (zrcadlení se Shiftem). */
  replace?: boolean;
}

/** Kopie stěn; vazbu na střechu si nechají (střecha se může kopírovat s nimi – uklidí ji volající). */
export function copyWalls(model: Model, p: CopyParams, ctx: CommandContext): { model: Model; created: Id[] } {
  const walls = p.wallIds.map((id) => wallOf(model, id));
  // Každá kopie patří podlaží svého originálu (výběr přes víc podlaží, RD-75).
  const storeyIds = walls.length ? walls.map((w) => w.storeyId) : fail('invalid', 'Nic není vybráno');
  const specs = walls.map((w) => copySpecOf(w, model));
  const conns = connectionsWithin(model, p.wallIds);
  let m = p.replace ? deleteElements(model, p.wallIds) : model;
  const created: Id[] = [];
  for (const t of p.transforms) {
    const moved = specs.map((s) => transformSpec(s, t));
    const r = instantiateWalls(m, storeyIds, moved, conns, ctx);
    m = r.model;
    created.push(...r.ids);
  }
  return { model: m, created };
}

export const wallCopy = defineCommand<CopyParams>({
  name: 'wall.copy',
  label: 'Kopírovat',
  description:
    'Vytvoří kopie vybraných stěn, jednu pro každou transformaci (posun, otočení, zrcadlení). ' +
    'Více transformací = pole. replace = původní stěny smazat. Kopie si nesou vzájemná napojení.',
  group: 'Úpravy',
  icon: 'copy',
  shortcut: 'K',
  params: S.object(
    {
      wallIds: WALL_IDS,
      transforms: { type: 'array', items: TRANSFORM_SCHEMA, minItems: 1 },
      replace: { type: 'boolean' },
    },
    ['wallIds', 'transforms'],
  ),
  run(model, p, ctx) {
    const r = copyWalls(model, p, ctx);
    return { model: dropFarRoofs(r.model, r.created), created: r.created };
  },
});
