// Příkazy: stěna z obrysu (Archicad Geometrie stěny „mnohoúhelníková“, STAV-steny-tvar) – obrysem, převodem
// uzavřené 2D čáry a kouzelnou hůlkou (klik do oblasti ohraničené 2D čarami a stěnami). Jeden materiál
// (typ s jednou vrstvou), výška a vazby jako u stěny, bez napojení vrstvami v rozích.
import type { DraftPath } from '../../drafting/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { IFC_CLASS } from '../../model/categories.ts';
import type { HeightBinding } from '../../model/height.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import {
  ccwOutline,
  OUTLINE_ARC_ERROR,
  outlineReferencePath,
  outlineToLocal,
  tooRoundOutline,
} from '../../wall/outline.ts';
import type { Wall } from '../../wall/types.ts';
import { FLAT_TOP } from '../../wall-height/top-profile.ts';
import { storeyOf, wallOf, wallTypeOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { HEIGHT_SCHEMA, placedHeight } from './shared.ts';

export const OUTLINE_SCHEMA: JsonSchema = S.object(
  {
    points: { type: 'array', items: S.point, description: 'body obrysu v půdorysu (mm), uzavřený' },
    bulges: {
      type: 'array',
      items: { type: 'number' },
      description: 'jedna hodnota na úsek (i poslední → první): tan(středový úhel / 4), 0 = rovný úsek',
    },
  },
  ['points', 'bulges'],
);

export interface OutlineParams {
  storeyId: Id;
  typeId: Id;
  outline: { points: Vec2[]; bulges: number[] };
  height?: HeightBinding;
  status?: Status;
}

/** Kontrola obrysu: aspoň 3 body (se dvěma jen s obloukem), bulge na každý úsek. */
export function checkOutline(o: { points: readonly Vec2[]; bulges: readonly number[] }): DraftPath {
  const arcs = o.bulges.some((b) => Math.abs(b) > 1e-9);
  if (o.points.length < (arcs ? 2 : 3)) fail('invalid', 'Obrys stěny potřebuje aspoň 3 body');
  if (o.bulges.length !== o.points.length)
    fail('invalid', 'bulges musí mít jednu hodnotu na každý úsek obrysu');
  if (tooRoundOutline(o.bulges)) fail('invalid', OUTLINE_ARC_ERROR);
  return { points: o.points, bulges: o.bulges, closed: true };
}

/** Nová stěna z obrysu v půdorysu (referenční čára = nejdelší rovná hrana). */
export function outlineWall(model: Model, p: OutlineParams, ctx: CommandContext): Wall {
  const storey = storeyOf(model, p.storeyId);
  wallTypeOf(model, p.typeId);
  const abs = ccwOutline(checkOutline(p.outline));
  const path = outlineReferencePath(abs);
  return {
    id: ctx.newId(),
    ifcClass: IFC_CLASS.wall,
    category: 'wall',
    discipline: 'architecture',
    status: p.status ?? 'new',
    variant: ctx.variant,
    storeyId: storey.id,
    typeId: p.typeId,
    path,
    referenceLine: 'face',
    side: 'left',
    height: placedHeight(model, storey.id, p.height),
    topProfile: FLAT_TOP,
    outline: outlineToLocal(abs, path),
  };
}

export const OUTLINE_BASE = {
  storeyId: S.id,
  typeId: { ...S.id, description: 'typ stěny s jednou vrstvou (jeden materiál, např. ŽB stěna 200)' },
  height: HEIGHT_SCHEMA,
  status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
};

export const wallFromOutline = defineCommand<OutlineParams>({
  name: 'wall.fromOutline',
  label: 'Stěna z obrysu',
  description:
    'Nakreslí stěnu s libovolným uzavřeným obrysem v půdorysu (úsečky i oblouky, jako mnohoúhelníková ' +
    'stěna v Archicadu). Jen typ s jednou vrstvou (jeden materiál); výška a vazby jako u stěny. Se sousedními ' +
    'stěnami se nenapojuje vrstvami, překryv se ořízne podle priority materiálu.',
  group: 'Stěna',
  params: S.object({ ...OUTLINE_BASE, outline: OUTLINE_SCHEMA }, ['storeyId', 'typeId', 'outline']),
  run(model, p, ctx) {
    const w = outlineWall(model, p, ctx);
    return { model: putElements(model, [w]), created: [w.id] };
  },
});

export const wallSetOutline = defineCommand<{ wallId: Id; outline: { points: Vec2[]; bulges: number[] } }>({
  name: 'wall.setOutline',
  label: 'Obrys stěny',
  description: 'Změní obrys stěny z obrysu (body a oblouky v půdorysu); výška, typ a vlastnosti zůstanou.',
  group: 'Stěna',
  params: S.object({ wallId: S.id, outline: OUTLINE_SCHEMA }, ['wallId', 'outline']),
  run(model, p) {
    const w = wallOf(model, p.wallId);
    if (!w.outline) fail('invalid', 'Stěna nemá obrys (jen stěna z obrysu)');
    const abs = ccwOutline(checkOutline(p.outline));
    const path = outlineReferencePath(abs);
    return { model: putElements(model, [{ ...w, path, side: 'left', outline: outlineToLocal(abs, path) }]) };
  },
});
