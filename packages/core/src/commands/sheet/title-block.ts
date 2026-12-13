// Příkazy razítek (návrh výkresových listů 3.6 a 3.9, V3): vlastní razítko projektu – nové, úprava (název,
// rozměr, obdélník loga), duplikát vestavěného i vlastního razítka, smazání (výkresy dostanou Razítko CZ)
// a vložení pole jako textu `{klíč}`. Čáry a texty razítka kreslí příkazy 2D kresby (`titleBlockId`).
import { uniqueName } from '../../model/unique-name.ts';
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import { DRAFT_DEFAULTS } from '../../drafting/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { findField } from '../../sheet/field-text.ts';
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
function blockDraft(
  m: Model,
  ctx: CommandContext,
  blockId: string,
  shape: DraftShape,
  pen: number,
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
    locked: false,
  };
}

export const titleBlockCreate = defineCommand<{ name?: string; width?: number; height?: number }>({
  name: 'titleBlock.create',
  label: 'Nové razítko',
  description:
    'Vytvoří prázdné vlastní razítko projektu s obrysem (výchozí 180 × 40 mm, ukotvené do pravého dolního rohu ' +
    'rámečku). Kresbu přidá draft.create › titleBlockId, pole titleBlock.addField; přiřadí sheet.update › titleBlockId.',
  group: 'Výkresy',
  params: S.object({ name: { type: 'string' }, width: SIZE('šířka'), height: SIZE('výška') }, []),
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
    const d = blockDraft(m, ctx, b.id, outline, g.blockPen);
    m = putDraft(m, d);
    return { model: m, created: [b.id, d.id] };
  },
});

export const titleBlockUpdate = defineCommand<{
  titleBlockId: string;
  name?: string;
  width?: number;
  height?: number;
  logo?: MmRect | null;
}>({
  name: 'titleBlock.update',
  label: 'Upravit razítko',
  description: 'Změní název, rozměr (mm) nebo obdélník loga vlastního razítka (logo null = bez loga).',
  group: 'Výkresy',
  params: S.object(
    { titleBlockId: S.id, name: { type: 'string' }, width: SIZE('šířka'), height: SIZE('výška'), logo: LOGO },
    ['titleBlockId'],
  ),
  run(model, p) {
    const b = blockOf(model, p.titleBlockId);
    const name = p.name === undefined ? b.name : p.name.trim();
    if (!name) fail('invalid', 'Název razítka nesmí být prázdný');
    const size = { width: p.width ?? b.width, height: p.height ?? b.height };
    const logo = checkLogo(size, p.logo === undefined ? b.logo : p.logo);
    const { logo: _old, ...rest } = b;
    return { model: putBlock(model, { ...rest, name, ...size, ...(logo ? { logo } : {}) }) };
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
    };
    let m = putBlock(model, b);
    const ids = new Map<string, string>();
    const items: DraftItem[] = cells
      ? cellBlockShapes(cells, sheetLook(model.display).g).map((x) =>
          blockDraft(m, ctx, b.id, x.shape, x.pen),
        )
      : paperDrafts(model, 'titleBlock', p.sourceId).map((d) => {
          const base = blockDraft(m, ctx, b.id, d.shape, d.pen);
          ids.set(d.id, base.id);
          return { ...d, id: base.id, owner: base.owner, locked: false };
        });
    for (const d of items) m = putDraft(m, d);
    if (src?.dims) m = putBlock(m, { ...b, dims: copyBlockDims(src.dims, ids, ctx.newId) });
    if (p.sheetId) {
      const sheet = m.sheets[p.sheetId] ?? fail('not-found', `Výkres ${p.sheetId} neexistuje`);
      m = { ...m, sheets: { ...m.sheets, [sheet.id]: { ...sheet, titleBlockId: b.id } } };
    }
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

export const titleBlockAddField = defineCommand<{
  titleBlockId: string;
  field: string;
  at: Vec2;
  prefix?: string;
  height?: number;
  fit?: number;
}>({
  name: 'titleBlock.addField',
  label: 'Vložit pole',
  description:
    'Vloží do vlastního razítka text s polem (nástroj Pole): field = klíč nebo český název pole (dotaz ' +
    'titleBlock.fields), at = vložný bod vlevo (mm od levého dolního rohu razítka), prefix = pevný text před ' +
    'polem („Měřítko: “), height = výška písma (mm, výchozí hodnota razítka), fit = šířka pole (delší se zmenší).',
  group: 'Výkresy',
  params: S.object(
    {
      titleBlockId: S.id,
      field: { type: 'string' },
      at: S.point,
      prefix: { type: 'string' },
      height: S.number('výška písma v mm', { minimum: 1, maximum: 20 }),
      fit: S.number('šířka pole v mm', { minimum: 2, maximum: 1000 }),
    },
    ['titleBlockId', 'field', 'at'],
  ),
  examples: [{ titleBlockId: 'TITLE_BLOCK_ID', field: 'Číslo výkresu', at: { x: 120, y: 5 } }],
  run(model, p, ctx) {
    blockOf(model, p.titleBlockId);
    const f =
      findField(model, p.field) ??
      fail('not-found', `Pole „${p.field}“ neexistuje (dotaz titleBlock.fields)`);
    const height = p.height ?? sheetLook(model.display).g.valueHeight;
    const shape: DraftShape = {
      kind: 'text',
      at: p.at,
      text: `${p.prefix ?? ''}{${f.key}}`,
      height,
      align: 'left',
      ...(p.fit ? { fit: p.fit } : {}),
    };
    const d = blockDraft(model, ctx, p.titleBlockId, shape, DRAFT_DEFAULTS.pen);
    return { model: putDraft(model, d), created: [d.id] };
  },
});

export const TITLE_BLOCK_COMMANDS = [
  titleBlockCreate,
  titleBlockUpdate,
  titleBlockDuplicate,
  titleBlockDelete,
  titleBlockAddField,
] as const;
