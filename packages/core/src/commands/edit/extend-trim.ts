// Příkazy Prodloužit a Oříznout (pravidla-interakce: Prodloužit a oříznout [R, 2026-11-29]; AutoCAD EXTEND /
// TRIM v rychlém režimu, Revit „Oříznout / prodloužit jeden prvek“, Archicad „Upravit k hraně“). Stejný
// výsledek jako klik nástrojem v půdorysu: hranice = všechny stěny (u trámu trámy) podlaží.
import type { PathEnd, Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { extendBeam } from '../beam/extend.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { extendWall, trimWall } from '../wall/extend-trim.ts';
import { extendDraft, trimDraft } from '../draft/extend-trim.ts';

const BOUNDARY_IDS: JsonSchema = {
  type: 'array',
  items: S.id,
  description: 'jen tyto prvky jsou hranice (např. viditelné v pohledu); bez = všechny stěny / trámy podlaží',
};

export interface ExtendParams {
  elementId: Id;
  end?: PathEnd;
  /** Bod kliknutí u konce, který se má prodloužit (bez `end`). */
  point?: Vec2;
  boundaryIds?: Id[];
}

function element(model: Model, id: Id) {
  return model.elements[id] ?? fail('not-found', `Prvek ${id} neexistuje`);
}

export const elementExtend = defineCommand<ExtendParams>({
  name: 'element.extend',
  label: 'Prodloužit',
  description:
    'Prodlouží konec stěny (po její ose, oblouk po kružnici) k nejbližší stěně, kterou prodloužení protne: ' +
    'konec skončí na jejím líci a uloží se napojení T. Trám se prodlouží k nejbližšímu trámu (zakončení ' +
    'k líci). 2D čára / oblouk / řetězová čára (id z draft.list) se prodlouží k nejbližší stěně, trámu nebo ' +
    'jiné 2D čáře. Konec = end, nebo point = bod u konce, který se má prodloužit (bližší konec).',
  group: 'Úpravy',
  shortcut: 'Shift+E',
  params: S.object(
    { elementId: S.id, end: S.enumOf(['start', 'end'], 'konec'), point: S.point, boundaryIds: BOUNDARY_IDS },
    ['elementId'],
  ),
  run(model, p, ctx) {
    const pick0 = { ...(p.end && { end: p.end }), ...(p.point && { point: p.point }) };
    const draft = model.drafts[p.elementId];
    if (draft) return extendDraft(model, draft, pick0, p.boundaryIds);
    const el = element(model, p.elementId);
    if (!p.end && !p.point) fail('invalid-params', 'Zadej konec (end) nebo bod u konce (point)');
    const pick = { ...(p.end && { end: p.end }), ...(p.point && { point: p.point }) };
    if (el.category === 'wall') return extendWall(model, el, pick, ctx, p.boundaryIds);
    if (el.category === 'beam') return extendBeam(model, el, pick, p.boundaryIds);
    return fail('invalid', 'Prodloužit jde stěna nebo trám');
  },
});

export const elementTrim = defineCommand<{ elementId: Id; point: Vec2; boundaryIds?: Id[] }>({
  name: 'element.trim',
  label: 'Oříznout',
  description:
    'Ořízne stěnu v místě point (bod na části, která se má odstranit) k nejbližším stěnám, které ji protínají: ' +
    'část u konce se odstraní a konec skončí na líci protínající stěny (napojení T); část mezi dvěma ' +
    'protínajícími stěnami se vyřízne a stěna se rozdělí na dvě (obě napojené v T). 2D čára (id z draft.list) ' +
    'se ořízne k stěnám, trámům a jiným 2D čarám (kružnice → oblouk, střed čáry → dvě čáry).',
  group: 'Úpravy',
  shortcut: 'Shift+T',
  params: S.object({ elementId: S.id, point: S.point, boundaryIds: BOUNDARY_IDS }, ['elementId', 'point']),
  run(model, p, ctx) {
    const draft = model.drafts[p.elementId];
    if (draft) return trimDraft(model, draft, p.point, ctx, p.boundaryIds);
    const el = element(model, p.elementId);
    if (el.category === 'wall') return trimWall(model, el, p.point, ctx, p.boundaryIds);
    if (el.category === 'beam')
      return fail('invalid', 'Trám se ořezává nástrojem Spojit prvky (E) – zakončení k prvku');
    return fail('invalid', 'Oříznout jde stěna');
  },
});
