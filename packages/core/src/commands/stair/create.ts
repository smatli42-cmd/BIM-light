// Příkazy Schodiště (S1): stair.create ze zadané čáry a stair.createPreset z tvaru (rovné, s mezipodestou,
// do L, U). Výchozí typ a sady pravidel ČSN se zkopírují z knihovny s prvním schodištěm (základ 21).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import { resolveHeight } from '../../model/height.ts';
import type { Model, VariantRef } from '../../model/types.ts';
import { stairSteps } from '../../stair/calc.ts';
import { stairGeometry } from '../../stair/geometry.ts';
import { defaultStairType } from '../../stair/library.ts';
import { cantileverWall } from '../../stair/wall.ts';
import { presetPoints, STAIR_SHAPES, STAIR_SHAPE_NAMES, type StairShape } from '../../stair/presets.ts';
import type { Stair } from '../../stair/types.ts';
import { createRailing } from '../railing/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  checkStair,
  cornersFor,
  GROUP,
  heightFrom,
  STAIR_FIELDS,
  supportsFrom,
  type StairFields,
} from './shared.ts';

interface CreateParams extends StairFields {
  storeyId: Id;
  points: Vec2[];
  railingTypeId?: Id;
}

/** Zábradlí po nakreslení (Ardit, Revit): na stranu / obě strany nového schodiště (S3). */
function withRailings(model: Model, s: Stair, p: CreateParams, newId: IdGenerator, variant: VariantRef) {
  if (s.railings === 'none') return { model, ids: [] as Id[] };
  const sides = s.railings === 'both' ? (['left', 'right'] as const) : [s.railings];
  let m = model;
  const ids: Id[] = [];
  for (const side of sides) {
    const segments = [{ kind: 'stair' as const, stairId: s.id, side }];
    const typed = p.railingTypeId ? { typeId: p.railingTypeId } : {};
    const r = createRailing(m, { segments, ...typed }, newId, variant);
    m = r.model;
    ids.push(r.id);
  }
  return { model: m, ids };
}

/** Konzolové schodiště bez zadané stěny: stěna u okraje ramene se naváže sama (stair/wall.ts). */
function autoWall(model: Model, s: Stair): Stair {
  if (s.wallId || model.stairTypes[s.typeId]?.structure !== 'cantilever') return s;
  const g = stairGeometry(model, s);
  const w = typeof g === 'string' ? null : cantileverWall(model, s, g);
  return w ? { ...s, wallId: w.wallId } : s;
}

/** Nové schodiště zapsané do modelu (s výchozím typem, když chybí). */
function createStair(model: Model, p: CreateParams, newId: IdGenerator, variant: VariantRef) {
  if (!model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
  const t = p.typeId ? { model, typeId: p.typeId } : defaultStairType(model, newId);
  if (!t.model.stairTypes[t.typeId]) fail('not-found', `Typ schodiště ${t.typeId} neexistuje`);
  const width = p.width ?? 1000;
  const s: Stair = {
    id: newId(),
    ifcClass: 'IfcStair',
    category: 'stair',
    discipline: 'architecture',
    status: p.status ?? 'new',
    variant,
    storeyId: p.storeyId,
    typeId: t.typeId,
    points: p.points.map((q) => ({ x: q.x, y: q.y })),
    lineAt: p.lineAt ?? 'center',
    width,
    corners: cornersFor(p.points, p.corners),
    winderMethod: p.winderMethod ?? 'proportional',
    landingDepth: p.landingDepth ?? width,
    height: heightFrom(p.storeyId, p),
    railings: p.railings ?? 'none',
    supports: supportsFrom(p.supports ?? []),
    startFooting: p.startFooting ?? null,
    wallId: p.wallId ?? null,
  };
  const st = checkStair(t.model, autoWall(t.model, s));
  const r = withRailings({ ...t.model, stairs: { ...t.model.stairs, [st.id]: st } }, st, p, newId, variant);
  return { model: r.model, created: [s.id, ...r.ids] };
}

export const stairCreate = defineCommand<CreateParams>({
  name: 'stair.create',
  label: 'Schodiště',
  description:
    'Vytvoří schodiště ze zadané čáry points (od nástupu k výstupu; v lomu podle corners podesta – rovně = ' +
    'mezipodesta, v pravém úhlu = podesta – nebo zabíhavé stupně v lomu do 150°). lineAt říká, kde čára leží v šířce ramene (osa / levý / pravý okraj ve ' +
    'směru výstupu). Výška z podlaží storeyId do podlaží nad (height null) nebo pevná; počet a výška stupňů ' +
    'se spočítají z typu (max. výška, min. hloubka stupně) podle ČSN 73 4130. Vrací id schodiště; ' +
    'výsledek a kontroly ukáže stair.list. railings = zábradlí po nakreslení (vrátí i jejich id).',
  group: GROUP,
  params: S.object(
    {
      storeyId: S.id,
      points: { type: 'array', items: S.point, minItems: 2 },
      ...STAIR_FIELDS,
      railingTypeId: { ...S.id, description: 'typ zábradlí po nakreslení (railingType.list)' },
    },
    ['storeyId', 'points'],
  ),
  run: (model, p, ctx) => createStair(model, p, ctx.newId, ctx.variant),
});

interface PresetParams extends Omit<StairFields, 'lineAt' | 'corners'> {
  railingTypeId?: Id;
  storeyId: Id;
  shape: StairShape;
  origin: Vec2;
  direction?: number;
  turn?: 'left' | 'right';
  gap?: number;
}

export const stairCreatePreset = defineCommand<PresetParams>({
  name: 'stair.createPreset',
  label: 'Schodiště z předvolby',
  description:
    'Vytvoří schodiště podle tvaru shape (' +
    STAIR_SHAPES.map((s) => `${s} = ${STAIR_SHAPE_NAMES[s]}`).join(', ') +
    '): origin = střed první podstupnice (nástup), direction = směr výstupu prvního ramene ve stupních ' +
    '(0 = +x, 90 = +y), turn = otočení L a U doleva / doprava, gap = zrcadlo mezi rameny U (mm, menší než ' +
    'šířka stupně), width = šířka ramene. Výška z podlaží storeyId do podlaží nad; ramena se dopočítají tak, ' +
    'aby stupně vyšly přesně (dvouramenné: první rameno o stupeň delší při lichém počtu). Vrací id schodiště.',
  group: GROUP,
  params: S.object(
    {
      storeyId: S.id,
      shape: S.enumOf(STAIR_SHAPES, 'tvar schodiště'),
      origin: S.point,
      direction: S.number('směr výstupu prvního ramene (°), výchozí 0'),
      turn: S.enumOf(['left', 'right'], 'otočení L a U (výchozí left)'),
      gap: S.number('zrcadlo U (mm), výchozí 0', { minimum: 0 }),
      ...Object.fromEntries(Object.entries(STAIR_FIELDS).filter(([k]) => k !== 'lineAt' && k !== 'corners')),
      railingTypeId: { ...S.id, description: 'typ zábradlí po nakreslení (railingType.list)' },
    },
    ['storeyId', 'shape', 'origin'],
  ),
  run(model, p, ctx) {
    const t = p.typeId ? { model, typeId: p.typeId } : defaultStairType(model, ctx.newId);
    const type = t.model.stairTypes[t.typeId] ?? fail('not-found', `Typ schodiště ${t.typeId} neexistuje`);
    if (!t.model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    const h = resolveHeight(t.model, heightFrom(p.storeyId, p));
    const rules = t.model.stairRules[type.rulesId];
    const steps = stairSteps(h.top - h.bottom, type.riserMax, type.treadMin, rules?.stepTarget);
    const width = p.width ?? 1000;
    const landingDepth = p.landingDepth ?? width;
    const r = presetPoints(
      {
        shape: p.shape,
        origin: p.origin,
        direction: p.direction ?? 0,
        turn: p.turn ?? 'left',
        width,
        gap: p.gap ?? 0,
        landingDepth,
      },
      steps,
    );
    if (typeof r === 'string') fail('invalid', r);
    const { shape: _s, origin: _o, direction: _d, turn: _t, gap: _g, ...rest } = p;
    return createStair(
      t.model,
      {
        ...rest,
        typeId: t.typeId,
        width,
        landingDepth,
        points: r.points,
        corners: r.corners,
        lineAt: 'center',
      },
      ctx.newId,
      ctx.variant,
    );
  },
});
