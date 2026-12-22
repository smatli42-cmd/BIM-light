// Posun vikýře za jeho otvor (oprava 2026-12-22): otvor v hlavní střeše je jen díl vikýře. Tažení otvoru nebo
// selection.move s otvorem ve výběru proto posune celý vikýř – stejně jako úchyt ve středu čela (podél okapu
// i od okapu, čelo v líci fasády jen podél). Ručně upravený (zamčený) otvor se posune sám.
import { dormerGeometry } from '../../dormer/geometry.ts';
import { dormerOf } from '../../dormer/generate.ts';
import type { Dormer } from '../../dormer/types.ts';
import { dot, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { roofOf } from '../roof/shared.ts';
import { fail, type CommandContext } from '../types.ts';
import { dormerUpdate } from './edit.ts';

/** Vikýř, který se posune za otvor `id`, nebo undefined (otvor v desce, střešní okno, zamčený otvor). */
export function dormerOfHole(m: Model, id: Id): Dormer | undefined {
  const o = m.slabOpenings[id];
  return o?.generator && !o.generator.locked ? dormerOf(m, id) : undefined;
}

/** Vikýř posunutý o vektor půdorysu (nevychází-li do roviny střechy, příkaz se odmítne). */
export function moveDormer(m: Model, d: Dormer, v: Vec2, ctx: CommandContext): Model {
  const g = dormerGeometry(m, roofOf(m, d.roofId), d);
  if (typeof g === 'string') return fail('invalid', `Vikýř nejde posunout: ${g}`);
  const { front, eaveDistance } = d.settings;
  const off = front === 'facade' ? 0 : dot(v, g.edge.n);
  const params = {
    dormerId: d.id,
    along: Math.round(d.along + dot(v, g.edge.d)),
    ...(Math.abs(off) > 0.5 && { eaveDistance: Math.max(0, Math.round(eaveDistance + off)) }),
  };
  return dormerUpdate.run(m, params, ctx).model;
}

/**
 * Posune vikýře, jejichž otvory jsou v `ids`; vrátí model a ostatní otvory, které se posunou samy. Vikýř na
 * střeše, která se posouvá také (`roofIds`), jde s ní – znovu se neposouvá.
 */
export function moveDormersByHoles(
  model: Model,
  ids: readonly Id[],
  v: Vec2,
  ctx: CommandContext,
  roofIds: readonly Id[] = [],
): { model: Model; rest: Id[] } {
  const hit = ids.map((id) => ({ id, d: dormerOfHole(model, id) }));
  const dormers = new Map(hit.flatMap(({ d }) => (d && !roofIds.includes(d.roofId) ? [[d.id, d]] : [])));
  let m = model;
  for (const d of dormers.values()) m = moveDormer(m, d, v, ctx);
  return { model: m, rest: hit.filter(({ d }) => !d).map(({ id }) => id) };
}
