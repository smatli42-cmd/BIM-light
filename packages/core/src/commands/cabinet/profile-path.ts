// Dráha profilového dílce (atyp A3b, STAV-nabytek-atyp A3b Rozhodl Code 10–13): body s oblouky v rovině
// (půdorys, čelo, levý / pravý bok), z kresby bloku, nebo kolem skříně po stranách. Kreslení v okně Editoru 2D:
// cabinet.editProfilePath připraví blok Dráha lišty, Hotovo spustí cabinet.applyProfilePath (jeden krok Zpět).
import { pathBlockCheck, pathBlockUses, pathFromDrafts } from '../../cabinet/part-path-block.ts';
import {
  fromPlane,
  PART_PLANES,
  pathIn2D,
  planeOffset,
  starterPath,
  type PartPathData,
  type PartPlane,
} from '../../cabinet/part-path.ts';
import { PART_SIDES, sidesPath, type CabinetProfilePart, type PartSide } from '../../cabinet/profile-part.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Block2D } from '../../block/types.ts';
import type { Vec3 } from '../../covering/frame.ts';
import type { DraftPath, DraftShape } from '../../drafting/types.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { pruneBlockDims } from '../../sheet/block-dims.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { blockOf2D, freeBlockName, putBlock2D } from '../block/shared.ts';
import { draftCreate } from '../draft/draft.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

const POINT3: JsonSchema = S.object({ x: { type: 'number' }, y: { type: 'number' }, z: { type: 'number' } }, [
  'x',
  'y',
  'z',
]);

export const PATH_FIELDS: Record<string, JsonSchema> = {
  path: {
    type: 'array',
    items: POINT3,
    minItems: 2,
    description: 'dráha v lokální soustavě skříně (x po čele, y dozadu, z nahoru od spodku; mm)',
  },
  arcs: {
    type: 'array',
    items: { oneOf: [{ type: 'number' }, { type: 'null' }] },
    description:
      'vyboulení úseků dráhy v rovině plane (tan(úhel/4), kladné = proti směru hodin v pohledu na rovinu; ' +
      'půlkruh 1, čtvrtkruh 0,4142); null / chybí = úsečka',
  },
  closed: { type: 'boolean', description: 'uzavřená dráha (poslední bod navazuje na první)' },
  plane: S.enumOf(
    PART_PLANES,
    'rovina dráhy: plan = půdorys (výchozí), front = čelo, left / right = bok zvenku; profil nahoru = k divákovi',
  ),
  blockId: { ...S.id, description: 'místo path: dráha z kresby bloku 2D (jeden tah čar, oblouků, křivek)' },
  offset: S.number('poloha roviny dráhy z bloku (plan: z, front: líc čela, left/right: líc boku; mm)'),
  sides: {
    type: 'array',
    items: S.enumOf(PART_SIDES, 'strana skříně'),
    description: 'místo path: kolem skříně po stranách left / front / right (navazující), profil vně',
  },
  z: S.number('výška dráhy po stranách od spodku skříně (mm), výchozí 0'),
};

export interface PathIn {
  path?: Vec3[];
  arcs?: (number | null)[];
  closed?: boolean;
  plane?: PartPlane;
  blockId?: string;
  offset?: number;
  sides?: PartSide[];
  z?: number;
}

/** Dráha z 2D (bloku) v rovině ve vzdálenosti off. */
function fromDraft(d: DraftPath, plane: PartPlane, off: number): PartPathData {
  const arcs = d.points.map((_, i) => d.bulges[i] ?? 0);
  return {
    path: d.points.map((q) => fromPlane(plane, q, off)),
    ...(arcs.some((k) => Math.abs(k) > 1e-9) && { arcs: arcs.map((k) => (Math.abs(k) > 1e-9 ? k : null)) }),
    ...(d.closed && { closed: true }),
    ...(plane !== 'plan' && { plane }),
  };
}

/** Dráha z parametrů: body s oblouky, kresba bloku, nebo strany; undefined = nic nezadáno. */
export function pathOf(m: Model, c: Cabinet, p: PathIn, old?: CabinetProfilePart): PartPathData | undefined {
  // Nové body bez plane zůstanou v rovině dosavadní dráhy (stejný výklad souřadnic jako dřív).
  const plane = p.plane ?? old?.plane ?? 'plan';
  if (p.path)
    return {
      path: p.path.map((q) => ({ x: q.x, y: q.y, z: q.z })),
      ...(p.arcs?.some((k) => k) && { arcs: p.arcs }),
      ...(p.closed && { closed: true }),
      ...(plane !== 'plan' && { plane }),
    };
  // Jen oblouky nebo uzavření bez dráhy: platí pro dosavadní body.
  const bare = !p.blockId && !p.sides && (p.arcs || p.closed !== undefined);
  if (old && bare && plane === (old.plane ?? 'plan')) {
    const { arcs = old.arcs, closed = old.closed } = p;
    return pathOf(
      m,
      c,
      { path: [...old.path], ...(arcs && { arcs: [...arcs] }), ...(closed && { closed }) },
      old,
    );
  }
  if (p.blockId) {
    blockOf2D(m, p.blockId);
    const r = pathFromDrafts(paperDrafts(m, 'block', p.blockId));
    if (!r.ok) fail('invalid', r.issues.map((i) => i.message).join('; '));
    return fromDraft(r.path, plane, p.offset ?? planeOffset(c, plane, p.z ?? 0));
  }
  if (p.sides)
    return {
      path: sidesPath(c, p.sides, p.z ?? 0) ?? fail('invalid', 'Strany musí navazovat (left, front, right)'),
    };
  // Jen nová rovina: výchozí dráha v ní (vodorovná čára po čele / boku), pak ji nakresli.
  if (p.plane && old && p.plane !== (old.plane ?? 'plan'))
    return { path: starterPath(c, p.plane), ...(p.plane !== 'plan' && { plane: p.plane }) };
  return undefined;
}

/** Profilový dílec s novou dráhou (pole dráhy nahrazená). */
export function withPath(part: CabinetProfilePart, d: PartPathData): CabinetProfilePart {
  const { arcs: _a, closed: _c, plane: _p, ...rest } = part;
  return { ...rest, ...d };
}

/** Kresba bloku nahrazená dráhou dílce (jedna křivka). */
export function drawPath(m: Model, blockId: string, d: PartPathData, ctx: CommandContext): Model {
  const old = paperDrafts(m, 'block', blockId).map((x) => x.id);
  let out: Model = { ...m, drafts: omitIds(m.drafts, old) };
  const p = pathIn2D(d);
  const segs = p.closed ? p.points.length : p.points.length - 1;
  const shape: DraftShape = {
    kind: 'polyline',
    path: { points: p.points, bulges: p.bulges.slice(0, segs), closed: p.closed },
  };
  out = draftCreate.run(out, { blockId, shape, pen: null, lineType: null, color: null }, ctx).model;
  // Kóty bloku na staré kresbě zmizí s ní (RD-100).
  return pruneBlockDims(out);
}

const partIn = (c: Cabinet, id: string): CabinetProfilePart =>
  c.profileParts?.find((x) => x.id === id) ?? fail('not-found', `Profilový dílec ${id} ve skříni není`);

const putPart = (c: Cabinet, part: CabinetProfilePart): Cabinet => ({
  ...c,
  profileParts: (c.profileParts ?? []).map((x) => (x.id === part.id ? part : x)),
});

const sameDraft = (a: PartPathData, b: PartPathData) =>
  JSON.stringify(pathIn2D(a)) === JSON.stringify(pathIn2D(b));

type PartRef = { cabinetId: string; partId: string };

export const cabinetEditProfilePath = defineCommand<PartRef & { plane?: PartPlane }>({
  name: 'cabinet.editProfilePath',
  label: 'Nakreslit dráhu',
  description:
    'Připraví dráhu profilového dílce ke kreslení v okně Editoru 2D: blok účelu Dráha lišty (mm roviny dráhy, ' +
    'x doprava, y nahoru v pohledu na rovinu) s platnou dráhou. plane = jiná rovina (dráha začne vodorovnou ' +
    'čarou po čele / boku). Pak app.editor {open: "editor2d", blockId} a draft.* s blockId, nakonec ' +
    'cabinet.applyProfilePath. Vrátí id nového bloku.',
  group: GROUP,
  params: S.object(
    { cabinetId: S.id, partId: { type: 'string' }, plane: PATH_FIELDS['plane'] as JsonSchema },
    ['cabinetId', 'partId'],
  ),
  run(model, p, ctx) {
    let c = cabinetOf(model, p.cabinetId);
    let part = partIn(c, p.partId);
    const moved = p.plane ? pathOf(model, c, { plane: p.plane }, part) : undefined;
    if (moved) c = putCabinet(model, putPart(c, (part = withPath(part, moved)))).cabinets[c.id] as Cabinet;
    const m0 = putCabinet(model, c);
    const id = part.pathBlockId;
    if (id && m0.blocks?.[id] && pathBlockUses(m0, id) === 1) {
      const r = pathBlockCheck(m0, id);
      const drawn = r?.ok ? fromDraft(r.path, part.plane ?? 'plan', pathIn2D(part).off) : null;
      if (drawn && sameDraft(drawn, part)) return { model: m0 };
      return { model: drawPath(m0, id, part, ctx) };
    }
    const blk: Block2D = {
      id: ctx.newId(),
      name: freeBlockName(model, `Dráha ${c.mark || c.name} – ${part.name}`),
      purpose: 'profilePath',
      units: 'model',
      base: { x: 0, y: 0 },
    };
    const m = putCabinet(putBlock2D(m0, blk), putPart(c, { ...part, pathBlockId: blk.id }));
    return { model: drawPath(m, blk.id, part, ctx), created: [blk.id] };
  },
});

/** Dráha dílce z kresby jeho bloku (rovina a poloha roviny zůstanou). */
export function pathFromBlock(m: Model, part: CabinetProfilePart): PartPathData {
  if (!part.pathBlockId) fail('invalid', `Lišta ${part.name} nemá kresbu dráhy (cabinet.editProfilePath)`);
  blockOf2D(m, part.pathBlockId);
  const r = pathBlockCheck(m, part.pathBlockId);
  if (!r?.ok) fail('invalid', (r?.issues ?? []).map((i) => i.message).join('; '));
  return fromDraft(r.path, part.plane ?? 'plan', pathIn2D(part).off);
}

export { partIn, putPart };
