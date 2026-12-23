// Příkazy razítek (návrh výkresových listů 3.6 a 3.9, V3): vlastní razítko projektu – nové, úprava (název,
// rozměr, obdélník loga), duplikát vestavěného i vlastního razítka, smazání (výkresy dostanou Razítko CZ)
// a vložení pole jako textu `{klíč}`. Čáry a texty razítka kreslí příkazy 2D kresby (`titleBlockId`).
import { uniqueName } from '../../model/unique-name.ts';
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import { DRAFT_DEFAULTS } from '../../drafting/types.ts';
import { bakeDim, relinkCopies } from '../../drafting/dim2d-live.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { sheetLook } from '../../sheet/look.ts';
import { copyBlockDims } from '../../sheet/block-dims.ts';
import { cellBlock } from '../../sheet/title-block-cells.ts';
import { cellBlockShapes } from '../../sheet/title-block-copy.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { TITLE_BLOCK_CZ, titleBlockExists, titleBlockName } from '../../sheet/title-block.ts';
import type { MmRect, TitleBlock } from '../../sheet/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { draftLayer, putDraft } from '../draft/shared.ts';

const SIZE = (what: string) => S.number(`${what} razítka (mm)`, { minimum: 10, maximum: 1000 });
const RECT: JsonSchema = S.object(
  { x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } },
  ['x', 'y', 'w', 'h'],
);
const LOGO: JsonSchema = {
  oneOf: [RECT, { type: 'null' }],
  description: 'obdélník loga (mm od levého dolního rohu razítka); null = bez loga',
};

export const blockOf = (m: Model, id: string): TitleBlock =>
  m.titleBlocks?.[id] ??
  fail(
    'not-found',
    titleBlockExists(m, id) ? 'Vestavěné razítko nejde měnit – duplikuj ho' : `Razítko ${id} neexistuje`,
  );

/** Razítko výkresu (titleBlock.create / duplicate › sheetId). */
function assignBlock(m: Model, sheetId: string, blockId: string): Model {
  const sheet = m.sheets[sheetId] ?? fail('not-found', `Výkres ${sheetId} neexistuje`);
  return { ...m, sheets: { ...m.sheets, [sheet.id]: { ...sheet, titleBlockId: blockId } } };
}

const putBlock = (m: Model, b: TitleBlock): Model => ({ ...m, titleBlocks: { ...m.titleBlocks, [b.id]: b } });

function checkLogo(b: { width: number; height: number }, l: MmRect | null | undefined): MmRect | undefined {
  if (!l) return undefined;
  if (l.w < 2 || l.h < 2) fail('invalid', 'Obdélník loga musí mít aspoň 2 × 2 mm');
  if (l.x < 0 || l.y < 0 || l.x + l.w > b.width + 0.01 || l.y + l.h > b.height + 0.01)
    fail('invalid', 'Logo musí ležet uvnitř razítka');
  return { x: l.x, y: l.y, w: l.w, h: l.h };
}

/** Jméno, které v projektu ještě není („Razítko kanceláře (2)“). */
const freeName = (m: Model, name: string): string =>
  uniqueName(
    Object.values(m.titleBlocks ?? {}).map((b) => b.name),
    name,
  );

/** Položka kresby razítka (texty bez pera dostanou pero 1). */
export function blockDraft(
  m: Model,
  ctx: CommandContext,
  blockId: string,
  shape: DraftShape,
  pen: number | null,
  locked = false,
): DraftItem {
  const owner = { kind: 'titleBlock' as const, titleBlockId: blockId };
  return {
    id: ctx.newId(),
    owner,
    shape,
    pen,
    lineType: DRAFT_DEFAULTS.lineType,
    color: null,
    annotationLayerId: draftLayer(m, owner),
    locked,
  };
}

export const titleBlockCreate = defineCommand<{
  name?: string;
  width?: number;
  height?: number;
  sheetId?: string;
}>({
  name: 'titleBlock.create',
  label: 'Nové razítko',
  description:
    'Vytvoří prázdné vlastní razítko projektu s obrysem (výchozí 180 × 40 mm, ukotvené do pravého dolního rohu ' +
    'rámečku). sheetId = rovnou přiřadit výkresu (jeden krok Zpět). Kresbu přidá draft.create › titleBlockId, ' +
    'pole titleBlock.addField; přiřadí i sheet.update › titleBlockId.',
  group: 'Výkresy',
  params: S.object(
    { name: { type: 'string' }, width: SIZE('šířka'), height: SIZE('výška'), sheetId: S.id },
    [],
  ),
  examples: [{ name: 'Razítko kanceláře', width: 180, height: 40 }],
  run(model, p, ctx) {
    const b: TitleBlock = {
      id: ctx.newId(),
      name: freeName(model, p.name?.trim() || 'Vlastní razítko'),
      width: p.width ?? 180,
      height: p.height ?? 40,
    };
    const g = sheetLook(model.display).g;
    const pts: Vec2[] = [
      { x: 0, y: 0 },
      { x: b.width, y: 0 },
      { x: b.width, y: b.height },
      { x: 0, y: b.height },
    ];
    const outline: DraftShape = {
      kind: 'polyline',
      path: { points: pts, bulges: [0, 0, 0, 0], closed: true },
    };
    let m = putBlock(model, b);
    // Obrys je zamčený (připomínka uživatele 2026-12-13): kóta ani tah ho neposune, posune se kresba uvnitř.
    const d = blockDraft(m, ctx, b.id, outline, g.blockPen, true);
    m = putDraft(m, d);
    if (p.sheetId) m = assignBlock(m, p.sheetId, b.id);
    return { model: m, created: [b.id, d.id] };
  },
});

/** Nejdelší strana listu (A4×6) – dál razítko od rohu rámečku nikdy neleží. */
const MAX_OFFSET = 1260;

export const titleBlockUpdate = defineCommand<{
  titleBlockId: string;
  name?: string;
  width?: number;
  height?: number;
  logo?: MmRect | null;
  offset?: Vec2;
}>({
  name: 'titleBlock.update',
  label: 'Upravit razítko',
  description:
    'Změní název, rozměr (mm) nebo obdélník loga vlastního razítka (logo null = bez loga). offset = posun ' +
    'celého razítka od pravého dolního rohu rámečku na všech výkresech s tímto razítkem (mm; x záporné = ' +
    'doleva, {x:0,y:0} = v rohu).',
  group: 'Výkresy',
  params: S.object(
    {
      titleBlockId: S.id,
      name: { type: 'string' },
      width: SIZE('šířka'),
      height: SIZE('výška'),
      logo: LOGO,
      offset: S.object({ x: { type: 'number' }, y: { type: 'number' } }, ['x', 'y']),
    },
    ['titleBlockId'],
  ),
  run(model, p) {
    const b = blockOf(model, p.titleBlockId);
    const name = p.name === undefined ? b.name : p.name.trim();
    if (!name) fail('invalid', 'Název razítka nesmí být prázdný');
    const size = { width: p.width ?? b.width, height: p.height ?? b.height };
    const logo = checkLogo(size, p.logo === undefined ? b.logo : p.logo);
    const { logo: _old, offset: oldOffset, ...rest } = b;
    const o = p.offset ?? oldOffset;
    if (o && Math.max(Math.abs(o.x), Math.abs(o.y)) > MAX_OFFSET)
      fail('invalid', `Posun razítka je větší než největší list (nejvýš ${MAX_OFFSET} mm od rohu rámečku)`);
    const offset = o && (Math.abs(o.x) > 1e-9 || Math.abs(o.y) > 1e-9) ? { x: o.x, y: o.y } : null;
    return {
      model: putBlock(model, {
        ...rest,
        name,
        ...size,
        ...(logo ? { logo } : {}),
        ...(offset ? { offset } : {}),
      }),
    };
  },
});

export const titleBlockDuplicate = defineCommand<{ sourceId: string; name?: string; sheetId?: string }>({
  name: 'titleBlock.duplicate',
  label: 'Duplikovat razítko',
  description:
    'Zkopíruje razítko do nového vlastního razítka projektu: vestavěné (cz = Razítko CZ, cz-studie = Razítko CZ – ' +
    'studie) se převede na 2D kresbu (čáry + texty s poli), vlastní se zkopíruje i s kresbou. sheetId = nové ' +
    'razítko rovnou přiřadit výkresu (jeden krok Zpět). Vrátí id nového.',
  group: 'Výkresy',
  params: S.object(
    {
      sourceId: { type: 'string', description: 'id razítka (titleBlock.list)' },
      name: { type: 'string' },
      sheetId: S.id,
    },
    ['sourceId'],
  ),
  examples: [{ sourceId: TITLE_BLOCK_CZ, name: 'Razítko kanceláře' }],
  run(model, p, ctx) {
    if (!titleBlockExists(model, p.sourceId)) fail('not-found', `Razítko ${p.sourceId} neexistuje`);
    const cells = cellBlock(p.sourceId);
    const src = model.titleBlocks?.[p.sourceId];
    const size = cells
      ? { width: cells.width, height: cells.rows.reduce((a, r) => a + r, 0) }
      : { width: src?.width ?? 180, height: src?.height ?? 40 };
    const logo = cells?.logo ?? src?.logo;
    const b: TitleBlock = {
      id: ctx.newId(),
      name: freeName(model, p.name?.trim() || `${titleBlockName(model, p.sourceId)} – kopie`),
      ...size,
      ...(logo ? { logo } : {}),
      ...(src?.offset ? { offset: src.offset } : {}),
    };
    let m = putBlock(model, b);
    const ids = new Map<string, string>();
    const items: DraftItem[] = cells
      ? cellBlockShapes(cells, sheetLook(model.display).g).map((x) =>
          blockDraft(m, ctx, b.id, x.shape, x.pen),
        )
      : paperDrafts(model, 'titleBlock', p.sourceId).map((orig) => {
          const d = bakeDim(model, orig);
          const base = blockDraft(m, ctx, b.id, d.shape, d.pen);
          ids.set(d.id, base.id);
          return { ...d, id: base.id, owner: base.owner, locked: false };
        });
    for (const d of relinkCopies(items, ids)) m = putDraft(m, d);
    if (src?.dims) m = putBlock(m, { ...b, dims: copyBlockDims(src.dims, ids, ctx.newId) });
    if (p.sheetId) m = assignBlock(m, p.sheetId, b.id);
    const created = [b.id, ...items.map((d) => d.id)];
    return { model: m, created };
  },
});

export const titleBlockDelete = defineCommand<{ titleBlockId: string }>({
  name: 'titleBlock.delete',
  label: 'Smazat razítko',
  description: 'Smaže vlastní razítko a jeho kresbu; výkresy, které ho používají, dostanou Razítko CZ.',
  group: 'Výkresy',
  params: S.object({ titleBlockId: S.id }, ['titleBlockId']),
  run(model, p) {
    const b = blockOf(model, p.titleBlockId);
    const { [b.id]: _gone, ...titleBlocks } = model.titleBlocks;
    const drafts = Object.fromEntries(
      Object.entries(model.drafts).filter(
        ([, d]) => !(d.owner.kind === 'titleBlock' && d.owner.titleBlockId === b.id),
      ),
    );
    const sheets = Object.fromEntries(
      Object.entries(model.sheets).map(([id, s]) => [
        id,
        s.titleBlockId === b.id ? { ...s, titleBlockId: TITLE_BLOCK_CZ } : s,
      ]),
    );
    return { model: { ...model, titleBlocks, drafts, sheets } };
  },
});

export const TITLE_BLOCK_COMMANDS = [
  titleBlockCreate,
  titleBlockUpdate,
  titleBlockDuplicate,
  titleBlockDelete,
] as const;
