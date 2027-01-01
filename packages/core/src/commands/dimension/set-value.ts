// Příkaz: změna čísla v kótě (základ 25; pravidla-interakce: kóty 1, 9; katalog kreslení 3.3–3.4).
// Pohne se vybraná stěna z dvojice, jinak ta, ze které kóta vznikla. Zámek se změnou čísla nemění.
import { arcData, leftNormal, mul, pathLength, rotatePath, tangentAt } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putDimensions } from '../../model/update.ts';
import { angleGeometry, facePath, isArcPath, measureDimension } from '../../dimension/measure.ts';
import { isCap } from '../../wall/edges.ts';
import {
  isOutlineRef,
  type Dimension,
  type FaceRef,
  type LengthDimension,
  type LinearDimension,
} from '../../dimension/types.ts';
import { translateOutlineOwner } from '../../dimension/outline-ref.ts';
import { putOpenings } from '../../model/update.ts';
import type { Opening } from '../../opening/types.ts';
import { assertOpenings } from '../opening/shared.ts';
import { dimensionOf, wallOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { CommandFailure, defineCommand, fail, type CommandContext } from '../types.ts';
import { setCeilingDim, sharedEdgeNote } from '../ceiling/dim-value.ts';
import { arcScale } from '../../dimension/arc-dim.ts';
import { curveWall } from '../wall/curve.ts';
import { setWallLength } from '../wall/endpoint.ts';
import { offsetWall, transformWalls } from '../wall/move.ts';
import { END_SCHEMA } from '../wall/shared.ts';
import type { PathEnd } from '../../geometry/index.ts';
import { applyDraftLength } from '../draft/dim-value.ts';

export interface SetValueParams {
  dimensionId: Id;
  value: number;
  /** Který odkaz kóty se hýbe (vybraná stěna); výchozí = ten, ze kterého kóta vznikla. */
  moveRef?: 0 | 1;
  /** U délkové kóty: uchopený konec stěny. */
  end?: PathEnd;
}

/** Největší odchylka výsledku od zadané hodnoty (mm nebo stupně); víc = kóta by ukázala jiné číslo (29-1). */
const OFF_BY = 0.5;

/** Ze dvou možných směrů vybere ten, po kterém má kóta požadovanou hodnotu. */
function closest(d: Dimension, value: number, tries: (() => Model)[]): Model {
  let best: { m: Model; err: number } | null = null;
  for (const attempt of tries) {
    try {
      const m = attempt();
      const err = Math.abs(measureDimension(m, d) - value);
      if (!best || err < best.err) best = { m, err };
    } catch (e) {
      if (!(e instanceof CommandFailure)) throw e;
    }
  }
  if (!best) return fail('invalid', 'Hodnotu kóty nelze nastavit');
  if (best.err > OFF_BY)
    fail(
      'invalid',
      `Hodnotu ${value} kóta mít nemůže – posun prvku ji na ni nepřivede (navázané prvky ho drží)`,
    );
  return best.m;
}

/**
 * Kóta k hraně otvoru (Z4): pohne se otvor po stěně; kóta mezi oběma hranami téhož otvoru = šířka
 * (druhá hrana stojí).
 */
function moveOpeningEdge(model: Model, d: LinearDimension, value: number, mover: 0 | 1): Model {
  const ref = d.refs[mover];
  if (isOutlineRef(ref)) return fail('invalid', 'Hrana desky není hrana otvoru ve stěně');
  const other = d.refs[mover === 0 ? 1 : 0];
  const o = model.openings[ref.openingId as Id] ?? fail('not-found', 'Otvor neexistuje');
  // Kóta po oblouku měří na líci; posun po referenční čáře je o poměr poloměrů jiný (Z5).
  const k = arcScale(model, d);
  const delta = (value - measureDimension(model, d)) * k;
  const put = (x: Opening) => () => assertOpenings(putOpenings(model, [x]), [x.id]);
  if (!isOutlineRef(other) && other.openingId === o.id) {
    const w = value * k;
    // Kóta od osy k hraně je polovina šířky: osa stojí, otvor se změní na obě strany.
    if (ref.face === 'axis' || other.face === 'axis') {
      const axis = o.offset + o.width / 2;
      return closest(d, value, [put({ ...o, width: 2 * w, offset: axis - w })]);
    }
    const width =
      ref.face === 'end' ? { ...o, width: w } : { ...o, width: w, offset: o.offset + o.width - w };
    return closest(d, value, [put(width)]);
  }
  return closest(d, value, [
    put({ ...o, offset: o.offset + delta }),
    put({ ...o, offset: o.offset - delta }),
  ]);
}

/** Kóta k hraně / rohu desky (D4): posune se celá deska (i s otvory jen v ní), nebo otvor v desce. */
function moveOutline(
  model: Model,
  d: LinearDimension,
  value: number,
  mover: 0 | 1,
  ctx: CommandContext,
): Model {
  const ref = d.refs[mover];
  const other = d.refs[mover === 0 ? 1 : 0];
  if (!isOutlineRef(ref)) return fail('invalid', 'Odkaz není hrana desky');
  if (ref.outline === 'ceiling') return setCeilingDim(model, d, value, mover, ctx);
  if (isOutlineRef(other) && other.ownerId === ref.ownerId)
    fail(
      'invalid',
      ref.outline === 'cabinet'
        ? 'Vzdálenost dílců téže skříně se mění v editoru skříně (přihrádky, dílec)'
        : ref.outline === 'item'
          ? 'Rozměr předmětu se mění v jeho panelu'
          : 'Rozměr desky se mění body obrysu (posunout bod)',
    );
  if (ref.outline === 'draft' && model.drafts[ref.ownerId]?.locked)
    fail('lock-violation', '2D kresba je zamčená');
  const n = leftNormal(tangentAt(facePath(model, other), 'start'));
  const delta = value - measureDimension(model, d);
  const at = (k: number) => () => translateOutlineOwner(model, ref, mul(n, k));
  return closest(d, value, [at(delta), at(-delta)]);
}

/** Délka líce, tětiva (konec klouže po kružnici), nebo poloměr líce (Z5). */
function applyLength(model: Model, d: LengthDimension, p: SetValueParams): Model {
  if (isOutlineRef(d.ref)) return applyDraftLength(model, d, p.value, p.end);
  return applyWallLength(model, d as LengthDimension & { ref: FaceRef }, p);
}

function applyWallLength(model: Model, d: LengthDimension & { ref: FaceRef }, p: SetValueParams): Model {
  const face = isCap(d.ref.face) || d.ref.face === 'layer' ? 'ref' : d.ref.face;
  const path = facePath(model, d.ref);
  const end = p.end ?? 'end';
  if ((d.measure ?? 'arc') === 'arc')
    return setWallLength(model, { wallId: d.ref.wallId, end, length: p.value, face });
  if (!isArcPath(path)) fail('invalid', 'Líc není oblouk');
  const a = arcData(path);
  if (d.measure === 'radius' || d.measure === 'diameter') {
    const r = d.measure === 'diameter' ? p.value / 2 : p.value;
    const ref = arcData(wallOf(model, d.ref.wallId).path as typeof path).radius;
    return curveWall(model, d.ref.wallId, Math.sign(a.sweep) * (ref + r - a.radius));
  }
  if (p.value >= 2 * a.radius)
    fail('invalid', `Tětiva musí být kratší než průměr (${Math.round(2 * a.radius)} mm)`);
  const length = 2 * a.radius * Math.asin(p.value / (2 * a.radius));
  return setWallLength(model, { wallId: d.ref.wallId, end, length, face });
}

function applyValue(model: Model, d: Dimension, p: SetValueParams, ctx: CommandContext): Model {
  const current = measureDimension(model, d);
  const delta = p.value - current;
  if (d.kind === 'length') return applyLength(model, d, p);
  const mover = p.moveRef ?? d.ownerRef;
  if (d.kind === 'linear') {
    const ref = d.refs[mover];
    if (isOutlineRef(ref)) return moveOutline(model, d, p.value, mover, ctx);
    if (ref.openingId) return moveOpeningEdge(model, d, p.value, mover);
    const twin = d.refs[mover === 0 ? 1 : 0];
    const cap = ref.face;
    if (isCap(cap)) {
      // Čelo volného konce: změna čísla prodlouží / zkrátí stěnu na tomto konci.
      const length = pathLength(facePath(model, { wallId: ref.wallId, face: 'ref' }));
      const dl = delta * arcScale(model, d);
      const at = (l: number) => () => setWallLength(model, { wallId: ref.wallId, end: cap, length: l });
      return closest(d, p.value, [at(length + dl), at(length - dl)]);
    }
    if (!isOutlineRef(twin) && ref.wallId === twin.wallId) {
      fail('invalid', 'Tloušťka stěny se mění v typu nebo příkazem Tloušťka stěny');
    }
    return closest(d, p.value, [
      () => offsetWall(model, ref.wallId, delta),
      () => offsetWall(model, ref.wallId, -delta),
    ]);
  }
  const g = angleGeometry(model, d.wallIds) ?? fail('invalid', 'Stěny se neprotínají');
  const rad = (delta * Math.PI) / 180;
  const wallId = d.wallIds[mover];
  const turn = (a: number) => () => transformWalls(model, [wallId], (path) => rotatePath(path, g.vertex, a));
  return closest(d, p.value, [turn(rad), turn(-rad)]);
}

export const dimensionSetValue = defineCommand<SetValueParams>({
  name: 'dimension.setValue',
  label: 'Změnit číslo kóty',
  description:
    'Nastaví hodnotu kóty posunem prvku: pohne se vybraná stěna (moveRef), jinak ta, ze které kóta vznikla; ' +
    'u délky se pohne uchopený konec. Zámek se tím nezapne ani nevypne.',
  group: 'Kóta',
  params: S.object(
    {
      dimensionId: S.id,
      value: S.number('mm nebo stupně', { exclusiveMinimum: 0 }),
      moveRef: { type: 'integer', enum: [0, 1] } as JsonSchema,
      end: END_SCHEMA,
    },
    ['dimensionId', 'value'],
  ),
  run(model, p, ctx) {
    const d = dimensionOf(model, p.dimensionId);
    const next = applyValue(model, d, p, ctx);
    const updated = next.dimensions[d.id];
    const note = sharedEdgeNote(model, next);
    return {
      model: updated?.locked ? putDimensions(next, [{ ...updated, value: p.value }]) : next,
      ...(note && { notes: [note] }),
    };
  },
});
