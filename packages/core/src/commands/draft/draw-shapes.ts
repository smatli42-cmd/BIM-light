// Kreslení dalších tvarů 2D kresby (ED3, návrh Editor 2D -2; AutoCAD POLYGON, ELLIPSE, SPLINE, HATCH › body):
// mnohoúhelník, elipsa a eliptický oblouk, volná křivka a šrafa klikem do uzavřené oblasti s ostrůvky. Elipsa
// a křivka jsou křivka z oblouků (drafting/curves.ts, Rozhodl Code 36, STAV-editor-2d). Zápis jde přes draft.create (stejné
// vlastnosti, vlastník a skupina anotací jako u každé kresby).
import { ownedBy } from '../../drafting/draw.ts';
import { ellipsePath, fitPath, polygonPath } from '../../drafting/curves.ts';
import { shapeSegments } from '../../drafting/path.ts';
import { regionAt } from '../../drafting/region.ts';
import type { DraftOwner, DraftShape } from '../../drafting/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { draftCreate } from './draft.ts';
import { OWNER_FIELDS, ownerOf, PROP_FIELDS, type OwnerParams } from './shared.ts';

type Props = OwnerParams & {
  pen?: number | null;
  lineType?: string;
  color?: string | null;
  annotationLayerId?: string;
};

const create = (m: Model, p: Props, shape: DraftShape, ctx: CommandContext) => {
  const { pen, lineType, color, annotationLayerId, storeyId, sectionId, sheetId, titleBlockId, blockId } = p;
  const props = {
    pen,
    lineType,
    color,
    annotationLayerId,
    storeyId,
    sectionId,
    sheetId,
    titleBlockId,
    blockId,
  };
  const clean = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined));
  return draftCreate.run(m, { ...clean, shape } as never, ctx);
};

const params = (own: Record<string, JsonSchema>, required: string[]) =>
  S.object({ ...OWNER_FIELDS, ...PROP_FIELDS, ...own }, required);

const OWNER_HELP = 'Vlastník jako u draft.create (storeyId / sectionId / sheetId / titleBlockId / blockId). ';

export const draftPolygon = defineCommand<
  Props & { center: Vec2; radius: number; sides: number; inscribed?: boolean; toward?: Vec2 }
>({
  name: 'draft.polygon',
  label: 'Mnohoúhelník',
  description:
    'Pravidelný mnohoúhelník (AutoCAD POLYGON) jako uzavřená křivka: center, radius (mm), sides (3–1024), ' +
    'inscribed = vepsaný kružnici (vrcholy na ní; výchozí false = opsaný, středy stran na kružnici), toward = ' +
    'bod, ke kterému míří první vrchol (vepsaný) / střed první strany (opsaný). ' +
    OWNER_HELP,
  group: 'Kresba 2D',
  params: params(
    {
      center: S.point,
      radius: { type: 'number', exclusiveMinimum: 0 },
      sides: { type: 'integer', minimum: 3, maximum: 1024 },
      inscribed: { type: 'boolean' },
      toward: S.point,
    },
    ['center', 'radius', 'sides'],
  ),
  run(model, p, ctx) {
    const path = polygonPath(p.center, p.radius, p.sides, p.inscribed ?? false, p.toward);
    return create(model, p, { kind: 'polyline', path }, ctx);
  },
});

export const draftEllipse = defineCommand<
  Props & { center: Vec2; axisEnd: Vec2; ratio: number; fromDeg?: number; toDeg?: number }
>({
  name: 'draft.ellipse',
  label: 'Elipsa',
  description:
    'Elipsa nebo eliptický oblouk (AutoCAD ELLIPSE): center, axisEnd = konec hlavní poloosy (určí délku ' +
    'a natočení), ratio = vedlejší / hlavní poloosa (0–1]; fromDeg, toDeg = eliptický oblouk proti směru hodin ' +
    'od hlavní osy (bez nich celá elipsa). Uloží se jako křivka z oblouků (jde odsadit, oříznout, kótovat). ' +
    OWNER_HELP,
  group: 'Kresba 2D',
  params: params(
    {
      center: S.point,
      axisEnd: S.point,
      ratio: { type: 'number', exclusiveMinimum: 0, maximum: 1 },
      fromDeg: S.number('začátek eliptického oblouku (°)'),
      toDeg: S.number('konec eliptického oblouku (°)'),
    },
    ['center', 'axisEnd', 'ratio'],
  ),
  run(model, p, ctx) {
    if (Math.hypot(p.axisEnd.x - p.center.x, p.axisEnd.y - p.center.y) < 1e-6)
      fail('invalid', 'Hlavní poloosa má nulovou délku');
    const path = ellipsePath(p.center, p.axisEnd, p.ratio, p.fromDeg ?? 0, p.toDeg ?? 360);
    return create(model, p, { kind: 'polyline', path }, ctx);
  },
});

export const draftSpline = defineCommand<Props & { points: Vec2[]; closed?: boolean }>({
  name: 'draft.spline',
  label: 'Volná křivka',
  description:
    'Hladká volná křivka přes body (AutoCAD SPLINE, PEDIT › Fit): points (alespoň 2), closed = uzavřená. ' +
    'Prochází každým bodem; uloží se jako křivka z oblouků. ' +
    OWNER_HELP,
  group: 'Kresba 2D',
  params: params({ points: { type: 'array', items: S.point, minItems: 2 }, closed: { type: 'boolean' } }, [
    'points',
  ]),
  run(model, p, ctx) {
    const path = fitPath(p.points, p.closed ?? false);
    if (!path) return fail('invalid', 'Křivka potřebuje alespoň dva různé body');
    return create(model, p, { kind: 'polyline', path }, ctx);
  },
});

/** Čáry vlastníka, které ohraničují oblasti (bez šraf, textů a kót). */
export function boundarySegments(m: Model, owner: DraftOwner) {
  return Object.values(m.drafts ?? {})
    .filter(
      (d) =>
        ownedBy(d, owner) &&
        (d.shape.kind === 'line' ||
          d.shape.kind === 'polyline' ||
          d.shape.kind === 'arc' ||
          d.shape.kind === 'circle'),
    )
    .flatMap((d) => shapeSegments(d.shape));
}

export const draftHatchAt = defineCommand<
  Props & {
    point: Vec2;
    islands?: boolean;
    hatchId?: string | null;
    hatchPen?: number;
    fillColor?: string | null;
    outline?: boolean;
  }
>({
  name: 'draft.hatchAt',
  label: 'Šrafa klikem do oblasti',
  description:
    'Šrafa do uzavřené oblasti kolem bodu point (AutoCAD HATCH › Vybrat body): hranici najde z čar, oblouků, ' +
    'kružnic a křivek téhož vlastníka (čáry se protínají i přesahují); útvary uvnitř jsou ostrůvky (islands, ' +
    'výchozí true; nejvnější). hatchId (null = jen výplň), hatchPen, fillColor, outline (výchozí false – obrys ' +
    'už kreslí čáry). Neuzavřená oblast = chyba. ' +
    OWNER_HELP,
  group: 'Kresba 2D',
  params: params(
    {
      point: S.point,
      islands: { type: 'boolean' },
      hatchId: { oneOf: [{ type: 'string' }, { type: 'null' }] },
      hatchPen: { type: 'integer' },
      fillColor: { oneOf: [{ type: 'string' }, { type: 'null' }] },
      outline: { type: 'boolean' },
    },
    ['point'],
  ),
  run(model, p, ctx) {
    const r = regionAt(boundarySegments(model, ownerOf(p)), p.point);
    if (!r) return fail('invalid', 'Bod neleží v uzavřené oblasti (hranici tvoří čáry, oblouky a křivky)');
    const shape: DraftShape = {
      kind: 'hatch',
      boundary: r.boundary,
      holes: p.islands === false ? [] : r.holes,
      hatchId: p.hatchId === undefined ? 'hatch.obecne' : p.hatchId,
      hatchPen: p.hatchPen ?? 1,
      fillColor: p.fillColor ?? null,
      outline: p.outline ?? false,
    };
    return create(model, p, shape, ctx);
  },
});

export const DRAFT_SHAPE_COMMANDS = [draftPolygon, draftEllipse, draftSpline, draftHatchAt];
