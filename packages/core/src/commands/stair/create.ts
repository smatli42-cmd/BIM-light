// Příkazy Schodiště (S1): stair.create ze zadané čáry a stair.createPreset z tvaru (rovné, s mezipodestou,
// do L, U). Výchozí typ a sady pravidel ČSN se zkopírují z knihovny s prvním schodištěm (základ 21).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import { resolveHeight } from '../../model/height.ts';
import type { Model, VariantRef } from '../../model/types.ts';
import { stairSteps, type StairSteps } from '../../stair/calc.ts';
import { mergeLandings } from '../../stair/footprint-edit.ts';
import { stairGeometry } from '../../stair/geometry.ts';
import { defaultStairType } from '../../stair/library.ts';
import { cantileverWall } from '../../stair/wall.ts';
import {
  ARC_SHAPES,
  presetPoints,
  STAIR_SHAPES,
  STAIR_SHAPE_NAMES,
  type StairShape,
} from '../../stair/presets.ts';
import { arcPresetZone } from '../../stair/presets-arc.ts';
import { DEFAULT_DIVISION, type StairZone } from '../../stair/footprint.ts';
import type { Stair } from '../../stair/types.ts';
import { createRailing } from '../railing/shared.ts';
import { S } from '../schema.ts';
import { STAIR_CREATE_EXAMPLES } from './examples.ts';
import { defineCommand, fail } from '../types.ts';
import {
  DIVISION_FIELDS,
  divisionFrom,
  withLineFootprint,
  withZones,
  ZONES_SCHEMA,
  type DivisionFields,
} from './intent.ts';
import {
  checkCorners,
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
  points?: Vec2[];
  footprint?: StairZone[];
  division?: DivisionFields;
  railingTypeId?: Id;
  footprintFrom?: 'line' | 'zones';
}

const FOOTPRINT_FROM = S.enumOf(
  ['line', 'zones'],
  'stopa z čáry: line = stair.update s čárou ji vytvoří znovu (výchozí), zones = uloží se po zónách ' +
    '(dál se upravuje stair.setFootprint)',
);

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
  if (!p.points && !p.footprint) fail('invalid-params', 'Zadejte points (čára) nebo footprint (zóny)');
  const width = p.width ?? 1000;
  const line = p.points ?? [];
  const base: Stair = {
    id: newId(),
    ifcClass: 'IfcStair',
    category: 'stair',
    discipline: 'architecture',
    status: p.status ?? 'new',
    variant,
    storeyId: p.storeyId,
    typeId: t.typeId,
    footprint: [],
    footprintFrom: 'line',
    division: divisionFrom(p.division ?? {}, DEFAULT_DIVISION),
    steps: {},
    points: line.map((q) => ({ x: q.x, y: q.y })),
    lineAt: p.lineAt ?? 'center',
    width,
    corners: cornersFor(line, p.corners),
    winderMethod: p.winderMethod ?? 'proportional',
    landingDepth: p.landingDepth ?? width,
    height: heightFrom(p.storeyId, p),
    railings: p.railings ?? 'none',
    supports: supportsFrom(p.supports ?? []),
    startFooting: p.startFooting ?? null,
    wallId: p.wallId ?? null,
  };
  if (!p.footprint) checkCorners(base);
  // Stopa: zadané zóny, nebo rychlé vytvoření z čáry se šířkou (rozhodnutí C1); dál je pevná.
  const lined = p.footprint ? withZones(base, p.footprint) : withLineFootprint(t.model, base);
  // `zones` = stopa z čáry se uloží po zónách a dál se z čáry nepřepočítá (nástroj, úchopy okrajů).
  const s =
    p.footprintFrom === 'zones' && !p.footprint ? withZones(lined, mergeLandings(lined.footprint)) : lined;
  const st = checkStair(t.model, autoWall(t.model, s));
  const r = withRailings({ ...t.model, stairs: { ...t.model.stairs, [st.id]: st } }, st, p, newId, variant);
  return { model: r.model, created: [s.id, ...r.ids] };
}

export const stairCreate = defineCommand<CreateParams>({
  name: 'stair.create',
  label: 'Schodiště',
  description:
    'Vytvoří schodiště. Stopa (kde jsou stupně a kde podesta) buď po zónách footprint (ramena s levým ' +
    'a pravým okrajem, podesty obrysem – přesně tam, kde je chcete; pravidla dělení division), nebo rychle ' +
    'ze zadané čáry points (od nástupu k výstupu; v lomu podle corners podesta – rovně = ' +
    'mezipodesta, v pravém úhlu = podesta – nebo zabíhavé stupně v lomu do 150°). lineAt říká, kde čára leží v šířce ramene (osa / levý / pravý okraj ve ' +
    'směru výstupu). Výška z podlaží storeyId do podlaží nad (height null) nebo pevná; počet a výška stupňů ' +
    'se spočítají z typu (max. výška, min. hloubka stupně) podle ČSN 73 4130. Vrací id schodiště; ' +
    'výsledek a kontroly ukáže stair.list. railings = zábradlí po nakreslení (vrátí i jejich id).',
  group: GROUP,
  examples: STAIR_CREATE_EXAMPLES,
  params: S.object(
    {
      storeyId: S.id,
      points: { type: 'array', items: S.point, minItems: 2 },
      footprint: ZONES_SCHEMA,
      division: {
        ...S.object(DIVISION_FIELDS, []),
        description: 'pravidla dělení stupňů (stair.setDivision)',
      },
      ...STAIR_FIELDS,
      railingTypeId: { ...S.id, description: 'typ zábradlí po nakreslení (railingType.list)' },
      footprintFrom: FOOTPRINT_FROM,
    },
    ['storeyId'],
  ),
  run: (model, p, ctx) => createStair(model, p, ctx.newId, ctx.variant),
});

interface PresetParams extends Omit<StairFields, 'lineAt' | 'corners'> {
  railingTypeId?: Id;
  footprintFrom?: 'line' | 'zones';
  storeyId: Id;
  shape: StairShape;
  origin: Vec2;
  direction?: number;
  turn?: 'left' | 'right';
  gap?: number;
  radius?: number;
  sweep?: number | null;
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
    'aby stupně vyšly přesně (dvouramenné: první rameno o stupeň delší při lichém počtu). Točité (curved): ' +
    'turn = kam se točí (střed oblouku na té straně), radius = vnitřní poloměr (zrcadlo), sweep = středový úhel ' +
    '(°, prázdné = z počtu stupňů a b typu, nejvýš 360); stopa se uloží jako zóna po oblouku. Vrací id schodiště.',
  group: GROUP,
  params: S.object(
    {
      storeyId: S.id,
      shape: S.enumOf(STAIR_SHAPES, 'tvar schodiště'),
      origin: S.point,
      direction: S.number('směr výstupu prvního ramene (°), výchozí 0'),
      turn: S.enumOf(['left', 'right'], 'otočení L a U (výchozí left)'),
      gap: S.number('zrcadlo U (mm), výchozí 0', { minimum: 0 }),
      radius: S.number('točité: vnitřní poloměr (mm), výchozí 500', { minimum: 20 }),
      sweep: {
        oneOf: [
          S.number('točité: středový úhel (°)', { exclusiveMinimum: 0, maximum: 360 }),
          { type: 'null' },
        ],
        description: 'točité: středový úhel (°); null / chybí = z počtu stupňů a b typu',
      },
      ...Object.fromEntries(Object.entries(STAIR_FIELDS).filter(([k]) => k !== 'lineAt' && k !== 'corners')),
      railingTypeId: { ...S.id, description: 'typ zábradlí po nakreslení (railingType.list)' },
      footprintFrom: FOOTPRINT_FROM,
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
    if (ARC_SHAPES.includes(p.shape)) return arcPreset(t.model, t.typeId, p, steps, width, ctx);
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

/** Předvolba po oblouku: stopa = jedna zóna po oblouku (K4a), uloží se po zónách. */
function arcPreset(
  model: Model,
  typeId: Id,
  p: PresetParams,
  steps: StairSteps,
  width: number,
  ctx: { newId: IdGenerator; variant: VariantRef },
) {
  const zone = arcPresetZone(
    {
      origin: p.origin,
      direction: p.direction ?? 0,
      turn: p.turn ?? 'left',
      width,
      radius: p.radius ?? 500,
      sweep: p.sweep ?? null,
    },
    steps,
  );
  if (typeof zone === 'string') fail('invalid', zone);
  const { shape: _s, origin: _o, direction: _d, turn: _t, gap: _g, radius: _r, sweep: _w, ...rest } = p;
  return createStair(
    model,
    { ...rest, typeId, width, footprint: [zone], footprintFrom: 'zones' },
    ctx.newId,
    ctx.variant,
  );
}
