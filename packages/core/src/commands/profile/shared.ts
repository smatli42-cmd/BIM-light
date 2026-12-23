// Společné části příkazů profilů (ED5, převzato z A3a): hledání profilu, zápis s přepsáním kopií u šatních
// tyčí, volné jméno, schéma obrysu a kresba obrysu do bloku profilu.
import type { Block2D } from '../../block/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { contourShapes } from '../../profile/block.ts';
import { syncRailProfiles } from '../../profile/rail.ts';
import type { Contour, ProfileDef } from '../../profile/types.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { omitIds } from '../../model/update.ts';
import { freeBlockName, putBlock2D } from '../block/shared.ts';
import { draftCreate } from '../draft/draft.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';

export const GROUP = 'Profily';

export const profileOf = (m: Model, id: string): ProfileDef =>
  m.profiles[id] ?? fail('not-found', `Profil ${id} v projektu není (profile.list)`);

/** Model s uloženým profilem; tyče z něj dostanou novou kopii jména a rozměru. */
export const putProfile = (m: Model, p: ProfileDef): Model =>
  syncRailProfiles({ ...m, profiles: { ...m.profiles, [p.id]: p } }, p);

export const freeProfileName = (m: Model, name: string): string =>
  uniqueName(
    Object.values(m.profiles).map((p) => p.name),
    name,
  );

const BULGES = {
  type: 'array',
  items: { type: 'number' },
  description: 'vyboulení úseků (tan(středový úhel / 4), 0 = úsečka); úsek i jde z bodu i do i + 1',
} as JsonSchema;

const RING: JsonSchema = S.object(
  { points: { type: 'array', items: S.point, minItems: 2 }, bulges: BULGES },
  ['points'],
);

export const CONTOUR: JsonSchema = S.object(
  {
    points: { type: 'array', items: S.point, minItems: 2 },
    bulges: BULGES,
    holes: { type: 'array', items: RING },
  },
  ['points'],
);

type RingIn = { points: Vec2[]; bulges?: number[] };
export type ContourIn = RingIn & { holes?: RingIn[] };

/** Vyboulení oblouku 350° – víc než skoro celý kruh je omyl (stejná mez jako u stěny, wall/shape.ts). */
const MAX_BULGE = Math.tan((350 * Math.PI) / 180 / 4);

function ringIn(r: RingIn): Contour {
  const bulges = r.points.map((_, i) => r.bulges?.[i] ?? 0);
  if (bulges.some((b) => Math.abs(b) > MAX_BULGE))
    fail('invalid', 'Oblouk obrysu smí mít nejvýš 350° (kruh zadej ze dvou oblouků)');
  return { points: r.points.map((p) => ({ x: p.x, y: p.y })), bulges };
}

export const contourIn = (c: ContourIn): Contour => {
  const holes = (c.holes ?? []).map(ringIn);
  return { ...ringIn(c), ...(holes.length && { holes }) };
};

/** Nový blok účelu Profil (mm modelu) s bodem vložení `base`. */
export function newProfileBlock(m: Model, name: string, base: Vec2, ctx: CommandContext) {
  const b: Block2D = {
    id: ctx.newId(),
    name: freeBlockName(m, name),
    purpose: 'profile',
    units: 'model',
    base: { x: base.x, y: base.y },
  };
  return { model: putBlock2D(m, b), block: b };
}

/** Kresba bloku nahrazená obrysem (kružnice / uzavřené křivky Dle hladiny); kóty bloku odpadnou. */
export function drawContour(m: Model, blockId: string, c: Contour, ctx: CommandContext): Model {
  const old = paperDrafts(m, 'block', blockId).map((d) => d.id);
  const b = m.blocks[blockId];
  let out: Model = { ...m, drafts: omitIds(m.drafts, old) };
  if (b?.dims) out = putBlock2D(out, { ...b, dims: {} });
  for (const shape of contourShapes(c))
    out = draftCreate.run(out, { blockId, shape, pen: null, lineType: null, color: null }, ctx).model;
  return out;
}
