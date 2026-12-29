// Každá kontrola celistvosti se musí ozvat na vymyšleném špatném záznamu (revize 12-29). Odkazy, které v ukázkách
// jsou, hlídá all-refs.test.ts; tady jsou ty, které v žádné ukázce nejsou, a poškozené tvary.
import { beforeAll, expect, it } from 'vitest';
import type { Model } from '../model/types.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { checkIntegrity } from './check.ts';
import type { IntegrityKind } from './types.ts';

type Rec = Record<string, unknown>;

/** Hodnota s jedním polem přepsaným podle cesty „a.0.b“; chybějící objekty a seznamy se založí. */
function put(v: unknown, path: readonly string[], value: unknown): unknown {
  const [key, ...rest] = path;
  if (key === undefined) return value;
  const next = put((v as Rec | undefined)?.[key], rest, value);
  if (!Array.isArray(v) && (v || !/^\d+$/.test(key))) return { ...(v as Rec), [key]: next };
  const list = [...((v as unknown[] | undefined) ?? [])];
  list[Number(key)] = next;
  return list;
}

const recordsOf = (m: Model, part: string): Rec[] =>
  Object.values(
    part.split('.').reduce<Rec>((v, k) => (v[k] ?? {}) as Rec, m as unknown as Rec) as Record<string, Rec>,
  );

let scenes: Model[] = [];
beforeAll(() => {
  const keys = [
    'dum',
    'podhledy-hrany',
    'calouneni',
    'editor-typu-povrchy',
    'spolecne-dily',
    'pult-knihovna',
  ];
  const built = keys.flatMap((k) => findSample(k) ?? []).map((s) => buildSample(s, sequentialIds()));
  const f = kindsScene();
  f.run('cabinetType.save', { cabinetId: Object.keys(f.model.cabinets)[0], name: 'Typ' });
  scenes = [f.model, ...built];
});

/** Porušení, která přibudou, když se prvnímu vyhovujícímu záznamu části přepíše pole. */
function spoil(part: string, path: string, value: unknown, fits: (r: Rec) => boolean) {
  const m = scenes.find((x) => recordsOf(x, part).some(fits));
  if (!m) throw new Error(`v žádné scéně není vhodný záznam: ${part}`);
  const rec = recordsOf(m, part).find(fits) as Rec;
  const full = [...part.split('.'), rec['id'] as string, ...path.split('.').filter(Boolean)];
  const wrong = path || !value ? value : { ...rec, ...(value as Rec) };
  const bad = checkIntegrity(put(m, full, wrong) as Model);
  expect(checkIntegrity(m)).toEqual([]);
  return bad.filter((i) => i.id === rec['id']).map((i) => ({ kind: i.kind, field: i.field }));
}

const GONE = 'neni';
const outline = (kind: string) => ({ outline: kind, ownerId: GONE, point: { kind: 'vertex', index: 0 } });
const any = () => true;
const kind =
  (value: string, key = 'kind') =>
  (r: Rec) =>
    r[key] === value;

/** Část, přepsané pole, špatná hodnota, pole v hlášce (když se liší), který záznam. */
type Row = readonly [string, string, unknown, string?, ((r: Rec) => boolean)?];

const LOST: readonly Row[] = [
  ...['draft', 'slabOpening', 'stair', 'footing', 'ceiling', 'item', 'slab', 'beam'].map((k): Row => [
    'dimensions',
    'refs.0',
    outline(k),
    'refs[0].ownerId',
    kind('linear'),
  ]),
  ['dimensions', '', { kind: 'angle', wallIds: [GONE, GONE] }, 'wallIds[0]', kind('linear')],
  ['planLevelDims', 'ref', { kind: 'ceilingDetail', sectionId: GONE }, 'ref.sectionId'],
  ['planLevelDims', 'ref', { kind: 'draft', draftId: GONE }, 'ref.draftId'],
  ['planLevelDims', 'ref', { kind: 'ceiling', ceilingId: GONE }, 'ref.ceilingId'],
  ['planLevelDims', 'ref', { kind: 'terrainMark', planLevelDimId: GONE }, 'ref.planLevelDimId'],
  ['sectionDims', 'a', { kind: 'side', side: 'edge', elementId: GONE }, 'a.elementId'],
  ['sectionDims', 'b', { kind: 'side', side: 'draft', elementId: GONE }, 'b.elementId'],
  ['sections', 'ceilingDetail', { viewId: GONE }, 'ceilingDetail.viewId'],
  ['sections', 'ceilingDetail', { typeId: GONE }, 'ceilingDetail.typeId'],
  ['sections', 'labelOffsets', { [GONE]: { wall: { x: 0, y: 0 } } }, `labelOffsets.${GONE}`],
  ['drafts', 'owner', { kind: 'sheet', sheetId: GONE }, 'owner.sheetId'],
  ['elements', 'variant', { kind: 'variant', setId: GONE, variantId: 'a' }, 'variant.setId'],
  ['elements', 'place', { kind: 'underRoof', roofId: GONE }, 'place.roofId', kind('beam', 'category')],
  ['slabOpenings', 'hostIds', [], 'hostIds'],
  ['stairs', 'supports', [{ beamTypeId: GONE }], 'supports[0].beamTypeId'],
  ['ceilings', 'levels', [{ typeId: GONE }], 'levels[0].typeId'],
  ['cabinets', 'profileParts', [{ profileId: GONE }], 'profileParts[0].profileId'],
  ['cabinets', 'profileParts', [{ materialId: GONE }], 'profileParts[0].materialId'],
  ['cabinets', 'shared', { from: GONE }, 'shared.from'],
  ['cabinets', 'shared', { to: GONE }, 'shared.to'],
  ['cabinets', 'table', { railProfileId: GONE }, 'table.railProfileId'],
  ['cabinets', 'table', { bars: [{ profileId: GONE }] }, 'table.bars[0].profileId'],
  ['cabinets', 'table', { bars: [{ typeId: GONE }] }, 'table.bars[0].typeId'],
  ['ceilingEdgeTypes', 'profileId', GONE],
  ['windowTypes', 'lintel.materialId', GONE],
  ['windowTypes', 'roof.lining.materialId', GONE],
  ['cabinetTypes', 'body.boards.0.materialId', GONE, 'body.boards[0].materialId'],
  ['cabinetTypes', 'body.boards.0.edgeProfiles', { left: GONE }, 'body.boards[0].edgeProfiles.left'],
  ['cabinetTypes', 'body.profileParts', [{ profileId: GONE }], 'body.profileParts[0].profileId'],
  ['cabinetTypes', 'body.profileParts', [{ materialId: GONE }], 'body.profileParts[0].materialId'],
  ['views', 'local', { overrideCombinationId: GONE }, 'local.overrideCombinationId'],
  ['views', 'layerCombinationId', GONE],
  ['views', 'activeAnnotationLayerId', GONE],
  ['views3d', 'storeyIds', [GONE], 'storeyIds[0]'],
  ['schedules', 'filter.storeyIds', [GONE], 'filter.storeyIds[0]'],
  ['pieceDrawings', 'parts', [{ id: GONE }], 'parts[0].id'],
];

const BROKEN: readonly Row[] = [
  ['elements', 'edges', [], undefined, kind('slab', 'category')],
  ['rooms', 'coverings.divisions', { w: null }, 'coverings.divisions.w'],
  ['rooms', 'coverings.divisions', { w: { parts: [] } }, 'coverings.divisions.w.dividers'],
  [
    'rooms',
    'coverings.divisions',
    { w: { dividers: [{ id: 'a' }], parts: [] } },
    'coverings.divisions.w.dividers[0]',
  ],
  ['itemTypes', 'source', { template: GONE }, 'source.template'],
  ['itemTypes', 'planSymbols', { front: {} }, 'planSymbols.front'],
  ['cabinets', 'fittings', [{ kind: 'graphic' }], 'fittings[0].graphic'],
  ['display.styles', '', null, ''],
];

const cases = (rows: readonly Row[], kindOf: IntegrityKind) =>
  rows.map((r) => [`${r[0]} – ${r[3] ?? r[1]} ${JSON.stringify(r[2])}`, r, kindOf] as const);

it.each([...cases(LOST, 'dangling-ref'), ...cases(BROKEN, 'malformed')])(
  'základy 1–3 / revize 41-1: kontrola se ozve na špatný záznam: %s',
  (_, [part, path, value, field = path, fits = any], expected) => {
    expect(spoil(part, path, value, fits)).toContainEqual({ kind: expected, field });
  },
);
