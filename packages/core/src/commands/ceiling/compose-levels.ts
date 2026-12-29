// Úrovně v popisu podhledu (ceiling.compose): úroveň s id zůstává v projektu a mění se jen v tom, co popis uvádí
// jinak, takže si nechá rastr kazet, výjimky hran i kóty. Úroveň bez id je nová, vynechaná se smaže.
import { composeLevels } from '../../ceiling/compose-form.ts';
import { ownEdges } from '../../ceiling/describe.ts';
import { edgeRows } from '../../ceiling/edge-rows.ts';
import { center } from '../../ceiling/level-snap.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { CommandFailure, fail, type CommandContext, type CommandResult } from '../types.ts';
import { ceilingSetEdge } from './edge.ts';
import { ceilingMoveLevel, ceilingUpdateLevel } from './level-edit.ts';
import { ceilingAddLevel, ceilingDeleteLevel } from './level.ts';
import { boxOfLevel, levelOf, levelsOf, solvedOf, withLevels } from './level-shared.ts';
import { ceilingOf, putCeilings } from './shared.ts';

type AddInput = Omit<Parameters<typeof ceilingAddLevel.run>[1], 'ceilingId'>;
export type LevelInput = AddInput & { id?: Id; edge?: string };

/** Rozdělaný podhled: každý krok je jeden příkaz nad výsledkem předchozího. */
export interface Work {
  model: Model;
  readonly created: Id[];
  readonly notes: string[];
}

/** Provede krok; chyba řekne, které části popisu se týká. */
export function step(w: Work, what: string, run: (m: Model) => CommandResult): readonly Id[] {
  try {
    const r = run(w.model);
    w.model = r.model;
    w.created.push(...(r.created ?? []));
    return r.created ?? [];
  } catch (e) {
    if (e instanceof CommandFailure) fail(e.code, `${what}: ${e.message}`);
    throw e;
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const near = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) < 0.5;
const nameOf = (l: LevelInput) => `Úroveň ${l.name ?? l.kind}`;

/** Popis hotové úrovně tak, jak ho dává ceiling.context. */
const formOf = (m: Model, ceilingId: Id, id: Id): Record<string, unknown> =>
  composeLevels(m, solvedOf(m, ceilingId)).find((l) => l.id === id) ?? {};

/** Hotová úroveň: provede jen to, co se od jejího popisu liší. */
function update(w: Work, ceilingId: Id, id: Id, l: LevelInput, ctx: CommandContext) {
  const was = formOf(w.model, ceilingId, id);
  if (l.kind !== was['kind'])
    fail('invalid-params', `${nameOf(l)}: druh hotové úrovně se nemění. Vynech id a vznikne nová.`);
  const { id: _id, kind: _kind, edge: _edge, center: to, bulges, points, ...rest } = l;
  const shape = { ...(points && { points }), ...(bulges && { bulges }) };
  const own = !same(points, was['points']) || !same(bulges, was['bulges']) ? shape : {};
  const change = Object.fromEntries(Object.entries({ ...rest, ...own }).filter(([k, v]) => !same(v, was[k])));
  if (Object.keys(change).length)
    step(w, nameOf(l), (m) => ceilingUpdateLevel.run(m, { ceilingId, levelId: id, ...change }, ctx));
  if (!to) return;
  step(w, nameOf(l), (m) => {
    const at = center(boxOfLevel(levelOf(ceilingOf(m, ceilingId), id)).box);
    if (near(at, to)) return { model: m };
    const vector = { x: to.x - at.x, y: to.y - at.y };
    return ceilingMoveLevel.run(m, { ceilingId, levelId: id, vector }, ctx);
  });
}

/** Pozdější úroveň překrývá dřívější: pořadí je podle popisu, když popis navazuje na hotové úrovně. */
function ordered(w: Work, ceilingId: Id, ids: readonly Id[]) {
  const c = ceilingOf(w.model, ceilingId);
  const levels = ids.map((id) => levelOf(c, id));
  if (
    !same(
      ids,
      levelsOf(c).map((l) => l.id),
    )
  )
    w.model = putCeilings(w.model, [withLevels(c, levels)]);
}

/** Tvar hrany úrovně dokola; hrana, která ho už má, zůstane i s výjimkami. */
function edges(w: Work, ceilingId: Id, id: Id, l: LevelInput, ctx: CommandContext) {
  const { edge } = l;
  if (!edge || (l.id && formOf(w.model, ceilingId, id)['edge'] === edge)) return;
  const own = ownEdges(edgeRows(w.model, solvedOf(w.model, ceilingId)), id);
  if (!own.length) w.notes.push(`${nameOf(l)}: tvar hrany nemá kam přijít, úroveň žádnou hranu nemá.`);
  for (const { pair } of own)
    step(w, nameOf(l), (m) => ceilingSetEdge.run(m, { ceilingId, a: pair[0], b: pair[1], edge }, ctx));
}

/** Úrovně, které popis neuvádí, zmizí; dělá se před změnou základní výšky. */
export function dropLevels(w: Work, ceilingId: Id, list: readonly LevelInput[], ctx: CommandContext) {
  const keep = new Set(list.map((l) => l.id));
  for (const l of levelsOf(ceilingOf(w.model, ceilingId)))
    if (!keep.has(l.id)) step(w, l.name, (m) => ceilingDeleteLevel.run(m, { ceilingId, levelId: l.id }, ctx));
}

/** Úrovně a potom tvary jejich hran: sousedy jde určit, až když jsou všechny. */
export function composeInto(w: Work, ceilingId: Id, list: readonly LevelInput[], ctx: CommandContext) {
  const kept = list.flatMap((l) => l.id ?? []);
  if (new Set(kept).size !== kept.length) fail('invalid-params', 'Stejné id úrovně je v levels dvakrát');
  const ids = list.map((l) => {
    if (l.id) return (update(w, ceilingId, l.id, l, ctx), l.id);
    const { edge: _edge, id: _id, ...add } = l;
    return step(w, nameOf(l), (m) => ceilingAddLevel.run(m, { ceilingId, ...add }, ctx))[0] ?? '';
  });
  if (kept.length) ordered(w, ceilingId, ids);
  list.forEach((l, i) => edges(w, ceilingId, ids[i] ?? '', l, ctx));
}
