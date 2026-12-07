// Příkaz Schodiště (S1): stair.create ze zadané čáry nebo stopy po zónách (předvolby v create-preset.ts).
// Výchozí typ a sady pravidel ČSN se zkopírují z knihovny s prvním schodištěm (základ 21).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model, VariantRef } from '../../model/types.ts';
import { mergeLandings } from '../../stair/footprint-edit.ts';
import { stairGeometry } from '../../stair/geometry.ts';
import { defaultStairType } from '../../stair/library.ts';
import { spindleOf } from '../../stair/checks-spindle.ts';
import { cantileverWall } from '../../stair/wall.ts';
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

export interface CreateParams extends StairFields {
  storeyId: Id;
  points?: Vec2[];
  footprint?: StairZone[];
  division?: DivisionFields;
  railingTypeId?: Id;
  footprintFrom?: 'line' | 'zones';
}

export const FOOTPRINT_FROM = S.enumOf(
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
  const t = model.stairTypes[s.typeId];
  if (s.wallId || t?.structure !== 'cantilever' || spindleOf(t)) return s;
  const g = stairGeometry(model, s);
  const w = typeof g === 'string' ? null : cantileverWall(model, s, g);
  return w ? { ...s, wallId: w.wallId } : s;
}

/** Nové schodiště zapsané do modelu (s výchozím typem, když chybí). */
export function createStair(model: Model, p: CreateParams, newId: IdGenerator, variant: VariantRef) {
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
