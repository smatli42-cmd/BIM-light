// Číslo kóty podhledu (P6): přepsání posune nebo roztáhne úroveň, změní šířku pásu, nebo šířku kaslíku u stěny. Místnost
// kóta nemění, ta drží stěny.
import { ceilingFrame } from '../../ceiling/dim-edges.ts';
import { opensWall } from '../../ceiling/edge-types.ts';
import { profiledRuns } from '../../ceiling/edge-bodies.ts';
import { solvedCeilings } from '../../ceiling/solve.ts';
import { measureDimension } from '../../dimension/measure.ts';
import type { LinearDimension, OutlineRef } from '../../dimension/types.ts';
import { sub } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { CommandFailure, fail, type CommandContext } from '../types.ts';
import { edgeTypeUpdate } from './edge-type.ts';
import { ceilingMoveLevel, ceilingUpdateLevel } from './level-edit.ts';
import { solvedOf } from './level-shared.ts';

type Attempt = () => Model;

/** Čím jde stranou `ref` pohnout o `delta`; `twin` = druhá strana kóty. */
function attempts(
  m: Model,
  ref: OutlineRef,
  twin: OutlineRef,
  delta: number,
  ctx: CommandContext,
): Attempt[] {
  const s = solvedOf(m, ref.ownerId);
  const ceilingId = ref.ownerId;
  const level = s.ceiling.levels?.find((l) => l.id === ref.boardId);
  const across = (ref.edge ?? 0) < 2;
  if (level?.shape.kind === 'band') {
    const { width } = level.shape;
    return [delta, -delta].map(
      (k) => () => ceilingUpdateLevel.run(m, { ceilingId, levelId: level.id, width: width + k }, ctx).model,
    );
  }
  if (level && twin.boardId === ref.boardId) {
    const value = Math.abs(delta);
    return [value, -value].map((k) => () => {
      const box = levelSize(m, ref, across) + k;
      const size = across ? { width: box } : { depth: box };
      return ceilingUpdateLevel.run(m, { ceilingId, levelId: level.id, ...size }, ctx).model;
    });
  }
  if (level) {
    const { toModel } = ceilingFrame(s);
    return [delta, -delta].map((k) => () => {
      const vector = sub(toModel(across ? { x: k, y: 0 } : { x: 0, y: k }), toModel({ x: 0, y: 0 }));
      return ceilingMoveLevel.run(m, { ceilingId, levelId: level.id, vector }, ctx).model;
    });
  }
  const types = new Map(
    profiledRuns(m, s).flatMap(({ run }) =>
      run.wall && opensWall(run.type.kind) ? [[run.type.id, run.type] as const] : [],
    ),
  );
  return [...types.values()].flatMap((t) =>
    [delta, -delta].map(
      (k) => () => edgeTypeUpdate.run(m, { edgeTypeId: t.id, width: (t.width ?? 0) + k }, ctx).model,
    ),
  );
}

function levelSize(m: Model, ref: OutlineRef, across: boolean): number {
  const refs = (across ? [0, 1] : [2, 3]).map((edge) => ({ ...ref, edge })) as [OutlineRef, OutlineRef];
  return measureDimension(m, { kind: 'linear', refs, offset: 0 } as unknown as LinearDimension);
}

/** Model, ve kterém kóta podhledu ukazuje `value`. */
export function setCeilingDim(
  m: Model,
  d: LinearDimension,
  value: number,
  mover: 0 | 1,
  ctx: CommandContext,
): Model {
  const [a, b] = d.refs as readonly [OutlineRef, OutlineRef];
  const delta = value - measureDimension(m, d);
  const order = mover === 0 ? [[a, b] as const, [b, a] as const] : [[b, a] as const, [a, b] as const];
  let why: string | null = null;
  for (const run of order.flatMap(([x, y]) => attempts(m, x, y, delta, ctx))) {
    try {
      const next = run();
      if (Math.abs(measureDimension(next, d) - value) < 0.5) return next;
    } catch (e) {
      if (!(e instanceof CommandFailure)) throw e;
      why ??= e.message;
    }
  }
  return fail('invalid', why ?? 'Tuhle míru drží stěny místnosti – změňte ji posunem stěny.');
}

/** Kóta změnila míru druhu kaslíku, který mají i jiné podhledy: hláška, ať změna jinde nepřekvapí. */
export function sharedEdgeNote(b: Model, m: Model): string | null {
  if (b.ceilingEdgeTypes === m.ceilingEdgeTypes) return null;
  const t = Object.values(m.ceilingEdgeTypes).find((x) => b.ceilingEdgeTypes[x.id] !== x);
  const users = solvedCeilings(m).filter((s) => profiledRuns(m, s).some(({ run }) => run.type.id === t?.id));
  return t && users.length > 1
    ? `${t.name}: míra se změnila u všech podhledů, které ho mají (${users.length}).`
    : null;
}
