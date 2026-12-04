// Příkaz: vložení stěn ze schránky (pravidla-interakce: Příkazy nad výběrem). Popis stěny je přesně to, co
// dává `specOf` – i lichoběžník a obrys (revize 09-1); obsah se kontroluje stejnými schématy jako wall.create.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES } from '../../model/types.ts';
import { topProfileError } from '../../wall-height/top-profile.ts';
import { REFERENCE_LINES } from '../../wall/types.ts';
import { PATH_SCHEMA, S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { transformSpec } from './copy.ts';
import { PROFILE_SCHEMA } from './height.ts';
import { instantiateWalls, type SpecConnection, type WallSpec } from './instantiate.ts';
import { HEIGHT_SCHEMA } from './shared.ts';

const mm = (what: string) => S.number(what, { exclusiveMinimum: 0 });

/** Otvor stěny v popisu: rozměry se kontrolují tady, umístění ve stěně hlídá editor po příkazu. */
const OPENING_SCHEMA: JsonSchema = {
  type: 'object',
  description: 'otvor stěny tak, jak ho vrací schránka (bez id a hostitele)',
  properties: {
    offset: S.number('začátek otvoru po stěně (mm)'),
    width: mm('šířka (mm)'),
    height: mm('výška (mm)'),
    sill: S.number('parapet (mm)'),
  },
  required: ['offset', 'width', 'height', 'sill'],
};

/** Obrys stěny z obrysu v místních souřadnicích referenční čáry (x po čáře, y ke straně tloušťky). */
const LOCAL_OUTLINE_SCHEMA: JsonSchema = S.object(
  {
    points: { type: 'array', items: S.point, minItems: 2 },
    bulges: { type: 'array', items: { type: 'number' }, minItems: 2 },
  },
  ['points', 'bulges'],
);

const SPEC_SCHEMA = S.object(
  {
    typeId: S.id,
    path: PATH_SCHEMA,
    side: S.enumOf(['left', 'right'], 'strana'),
    referenceLine: S.enumOf(
      REFERENCE_LINES,
      'referenční čára (face = líc u první vrstvy, opp-face = protilehlý líc)',
    ),
    height: HEIGHT_SCHEMA,
    topProfile: PROFILE_SCHEMA,
    status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
    discipline: { type: 'string', description: 'profese' },
    openings: { type: 'array', items: OPENING_SCHEMA },
    taper: S.object(
      { start: mm('proměnná vrstva na začátku (mm)'), end: mm('proměnná vrstva na konci (mm)') },
      ['start', 'end'],
    ),
    outline: LOCAL_OUTLINE_SCHEMA,
  },
  ['typeId', 'path', 'side', 'referenceLine'],
);

const SIDE_SCHEMA = S.object(
  { index: { type: 'integer' }, at: S.enumOf(['ATSTART', 'ATEND', 'ATPATH'], 'místo') },
  ['index', 'at'],
);

/** Co schéma nepozná: pořadí bodů horního profilu, počet oblouků obrysu, lichoběžník na oblouku. */
function specError(s: WallSpec): string | null {
  const profile = s.topProfile ? topProfileError(s.topProfile) : null;
  if (profile) return profile;
  if (s.outline && s.outline.bulges.length !== s.outline.points.length)
    return 'Obrys stěny: bulges musí mít jednu hodnotu na každý úsek';
  if (s.taper && s.path.kind === 'arc' && Math.abs(s.path.bulge) > 1e-9)
    return 'Lichoběžníková stěna může být jen přímá';
  return null;
}

export interface PasteParams {
  storeyId: Id;
  walls: WallSpec[];
  connections?: SpecConnection[];
  vector?: Vec2;
}

export const wallPaste = defineCommand<PasteParams>({
  name: 'wall.paste',
  label: 'Vložit',
  description:
    'Vloží stěny ze schránky (popis stěn a jejich napojení), posunuté o vektor. Popis nese i otvory, ' +
    'lichoběžník (taper) a obrys stěny z obrysu (outline, místní souřadnice referenční čáry).',
  group: 'Úpravy',
  shortcut: 'Ctrl+V',
  params: S.object(
    {
      storeyId: S.id,
      walls: { type: 'array', items: SPEC_SCHEMA, minItems: 1 },
      connections: {
        type: 'array',
        items: S.object({ relating: SIDE_SCHEMA, related: SIDE_SCHEMA }, ['relating', 'related']),
      },
      vector: S.point,
    },
    ['storeyId', 'walls'],
  ),
  run(model, p, ctx) {
    for (const s of p.walls) {
      const err = specError(s);
      if (err) fail('invalid', err);
    }
    const n = p.walls.length;
    const inSet = (i: number) => i >= 0 && i < n;
    if ((p.connections ?? []).some((c) => !inSet(c.relating.index) || !inSet(c.related.index)))
      fail('invalid', 'Napojení odkazuje na stěnu mimo vkládanou sadu');
    const v = p.vector ?? { x: 0, y: 0 };
    const specs = p.walls.map((s) => transformSpec(s, { kind: 'translate', vector: v }));
    const r = instantiateWalls(model, p.storeyId, specs, p.connections ?? [], ctx);
    return { model: r.model, created: r.ids };
  },
});
