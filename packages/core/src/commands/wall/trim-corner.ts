// Oříznout u napojení T → roh L (pravidla-interakce: Prodloužit a oříznout; hlášení uživatele 2026-11-29).
// Když řezná stěna končí v T na odstraňované části u řezu, po ořezu by konec stěny zůstal přímo u jejího
// konce: obě stěny se napojí do rohu jako u Do rohu (Revit „Oříznout/prodloužit do rohu“) – oba konce do
// průsečíku referenčních čar, vztah ATSTART / ATEND obou (základ 24); čistý roh dořeší spoj vrstev.
import { carrierOf, dist, endPoint, intersectNearest, withEnd, type PathEnd } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements, putRelations, removeRelations } from '../../model/update.ts';
import type { WallConnection } from '../../relation/types.ts';
import type { TrimCut } from '../../trim/plan.ts';
import { connectionsOf, endToType, findWall, sidesFor, typeToEnd, wallSection } from '../../wall/queries.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import type { CommandContext, CommandResult } from '../types.ts';
import { assertPath } from './shared.ts';

/** Konec hranice napojený v T na stěnu `w` přímo u řezu (do součtu tlouštěk obou stěn), jinak null. */
function teeEndAtCut(model: Model, w: Wall, cut: TrimCut): PathEnd | null {
  const t = findWall(model, cut.targetId);
  if (!t) return null;
  const reach = wallSection(model, w).thickness + wallSection(model, t).thickness + 1;
  for (const c of connectionsOf(model, w.id)) {
    const { own, other } = sidesFor(c, w.id);
    if (own.at !== 'ATPATH' || other.wallId !== t.id) continue;
    const te = typeToEnd(other.at);
    if (te && dist(endPoint(t.path, te), cut.point) <= reach) return te;
  }
  return null;
}

/** Řez upravený na roh: bod v průsečíku referenčních čar a konec hranice, který se napojí. */
export function cornerCut(model: Model, w: Wall, cut: TrimCut): TrimCut {
  const te = teeEndAtCut(model, w, cut);
  const t = findWall(model, cut.targetId);
  if (!te || !t) return cut;
  const at = intersectNearest(carrierOf(w.path), carrierOf(t.path), cut.point);
  return at ? { ...cut, point: at, corner: te } : cut;
}

/** Konec stěny i konec hranice do rohu; dosavadní napojení obou konců a T mezi nimi se nahradí. */
export function cornerTo(
  model: Model,
  wallId: Id,
  end: PathEnd,
  cut: TrimCut & { corner: PathEnd },
  ctx: CommandContext,
): CommandResult {
  const w = wallOf(model, wallId);
  const t = wallOf(model, cut.targetId);
  const nw: Wall = { ...w, path: withEnd(w.path, end, cut.point) };
  const nt: Wall = { ...t, path: withEnd(t.path, cut.corner, cut.point) };
  assertPath(nw.path);
  assertPath(nt.path);
  const drop = [
    ...connectionsOf(model, w.id).filter((c) => {
      const { own, other } = sidesFor(c, w.id);
      return own.at === endToType(end) || other.wallId === t.id;
    }),
    ...connectionsOf(model, t.id).filter((c) => sidesFor(c, t.id).own.at === endToType(cut.corner)),
  ];
  const rel: WallConnection = {
    id: ctx.newId(),
    kind: 'wall-connection',
    relating: { wallId: t.id, at: endToType(cut.corner) },
    related: { wallId: w.id, at: endToType(end) },
  };
  const m = putElements(removeRelations(model, [...new Set(drop.map((c) => c.id))]), [nw, nt]);
  return { model: putRelations(m, [rel]), created: [rel.id] };
}
