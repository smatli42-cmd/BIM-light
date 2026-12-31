// Otvory v popisu stěn ze schránky (wall.paste): úplný popis otvoru, jak ho dává `openingSpecOf`. Neúplný
// otvor ani neznámý typ výplně se do modelu nepustí; umístění ve stěně hlídá editor po příkazu.
import type { Model } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { FLOOR_SPLITS, PLAN_DISPLAYS } from '../../opening/types.ts';
import { REVEAL_WRAPS } from '../../window/types.ts';
import { EFFECT_SCHEMA } from '../../style/package-schema.ts';
import { S, type JsonSchema } from '../schema.ts';
import { SHADING_FIELDS } from '../window/shading.ts';
import type { WallSpec } from './instantiate.ts';

const mm = (what: string) => S.number(what, { exclusiveMinimum: 0 });
const REF_OPP = S.enumOf(['ref', 'opp'], 'líc: referenční, nebo protilehlý');
const SILL_SHAPE = S.enumOf(['straight', 'wall'], 'parapet: rovný, nebo podle stěny');

const REVEAL_WRAP = S.enumOf(REVEAL_WRAPS, 'napojení vrstev: podle stěny, nebo nezalamovat');

const PROFILE: JsonSchema = {
  description: 'tvar otvoru: obdélník, nebo mnohoúhelník',
  oneOf: [
    S.object({ kind: S.enumOf(['rect'], 'obdélník') }, ['kind']),
    S.object(
      { kind: S.enumOf(['polygon'], 'mnohoúhelník'), points: { type: 'array', items: S.point, minItems: 3 } },
      ['kind', 'points'],
    ),
  ],
};

const FILL = S.object(
  {
    typeId: S.id,
    openSide: REF_OPP,
    mirror: { type: 'boolean' },
    sillShape: S.object({ inner: SILL_SHAPE, outer: SILL_SHAPE }, []),
    insulationOverlap: S.number('přetažení zateplení přes rám (mm)'),
    insulationOverlapTop: S.number('přetažení zateplení přes rám nahoře (mm)'),
    insulationReveal: S.number('tloušťka izolace v ostění (mm)'),
    insulationRevealTop: S.number('tloušťka izolace v ostění nahoře (mm)'),
    revealWrap: S.object({ exterior: REVEAL_WRAP, interior: REVEAL_WRAP }, []),
    shading: { oneOf: [S.object(SHADING_FIELDS, []), { type: 'null' }] },
    tag: { type: 'string' },
    tagOffset: S.point,
    labelTypes: S.object({ 'window.tag': S.id, 'door.label': S.id, 'door.tag': S.id }, []),
    tagLeader: { type: 'boolean' },
  },
  ['typeId', 'openSide', 'mirror'],
);

export const OPENING_SCHEMA: JsonSchema = S.object(
  {
    discipline: { type: 'string' },
    status: S.enumOf(STATUSES, 'stav'),
    offset: S.number('začátek otvoru po stěně (mm)'),
    width: mm('šířka (mm)'),
    height: mm('výška (mm)'),
    sill: S.number('parapet (mm)'),
    kind: S.enumOf(['through', 'niche'], 'průchozí otvor, nebo nika'),
    depth: S.number('hloubka niky (mm)'),
    side: REF_OPP,
    profile: PROFILE,
    floorSplit: S.enumOf(FLOOR_SPLITS, 'podlaha v otvoru'),
    jambs: S.enumOf(['radial', 'parallel'], 'ostění v obloukové stěně'),
    planDisplay: S.enumOf(PLAN_DISPLAYS, 'zobrazení v půdorysu'),
    graphicOverride: EFFECT_SCHEMA,
    fill: FILL,
    generator: { type: 'object', description: 'značka generátoru – vložená kopie ji nedostane' },
    scupper: S.object({ projection: S.number('vyložení chrliče (mm)') }, ['projection']),
  },
  ['discipline', 'status', 'offset', 'width', 'height', 'sill', 'kind', 'depth', 'side', 'profile'],
);

/** Výplň musí mít typ, který v projektu je. */
export function fillTypeError(model: Model, s: WallSpec): string | null {
  const bad = s.openings?.find((o) => o.fill && !Object.hasOwn(model.windowTypes, o.fill.typeId));
  return bad ? `Typ okna / dveří ${bad.fill?.typeId} v projektu není` : null;
}

/** Vložený otvor nepatří generátoru originálu (přepočet vikýře by ho jinak bral za svůj). */
export function withoutGenerators(s: WallSpec): WallSpec {
  if (!s.openings) return s;
  return { ...s, openings: s.openings.map(({ generator: _g, ...o }) => o) };
}
