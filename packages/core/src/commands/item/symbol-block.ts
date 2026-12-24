// Půdorysná značka typu předmětu v okně Editoru 2D (návrh Značky 2D kap. 13, Z3 = ED7 pro předměty; z J8):
// blok účelu Značka typu předmětu (mm modelu, bod vložení = počátek značky) s platnou značkou a podkladem těles
// (pomocné čáry); Hotovo uloží kresbu jako vlastní značku typu (itemType.applySymbol). Jen směr shora.
import type { Block2D, BlockItemSymbol } from '../../block/types.ts';
import { ITEM_DRAW_ITEMS } from '../../item/draw-items.ts';
import { symbolBlockOf } from '../../item/symbol-block.ts';
import { draftsSymbol, symbolDrafts } from '../../item/symbol-drafts.ts';
import { symbolUnderlay, typeSymbol } from '../../item/symbol.ts';
import type { ItemType, SymbolDetail } from '../../item/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { pruneBlockDims } from '../../sheet/block-dims.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { freeBlockName, putBlock2D } from '../block/shared.ts';
import { draftCreate } from '../draft/draft.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { GROUP, itemTypeOf, putItemType } from './shared.ts';
import { checkShapes, DETAIL_SCHEMA, withSymbol } from './symbol.ts';

const DETAIL_NAMES: Readonly<Record<SymbolDetail, string>> = {
  coarse: 'hrubá',
  medium: 'střední',
  fine: 'jemná',
};

/** Barva výplně v kresbě bloku = výchozí barva položky grafiky Předmět – výplň. */
const fillColor = (): string =>
  ITEM_DRAW_ITEMS.find((i) => i.key === 'item.fill')?.defaults.medium.color ?? '#c8c8c8';

/** Kresba bloku nahrazená platnou značkou a podkladem těles (role pomocná, netiskne se). */
function drawSymbol(m: Model, blockId: Id, t: ItemType, k: BlockItemSymbol, ctx: CommandContext): Model {
  const old = paperDrafts(m, 'block', blockId).map((d) => d.id);
  let out: Model = { ...m, drafts: omitIds(m.drafts, old) };
  const sym = typeSymbol(t, k.detail, m);
  const put = (shape: unknown, role: string, lineType: string | null) => {
    const p = { blockId, shape, role, pen: null, lineType, color: null };
    out = draftCreate.run(out, p as Parameters<typeof draftCreate.run>[1], ctx).model;
  };
  for (const ring of symbolUnderlay(t, sym.width, sym.depth, m))
    put({ kind: 'polyline', path: { points: ring, bulges: ring.map(() => 0), closed: true } }, 'aux', null);
  for (const d of symbolDrafts(sym.shapes, fillColor())) put(d.shape, d.role, d.lineType);
  // Kóty bloku na staré kresbě zmizí s ní (RD-100).
  return pruneBlockDims(out);
}

const PARAMS = S.object({ typeId: S.id, detail: DETAIL_SCHEMA }, ['typeId', 'detail']);
type P = { typeId: Id; detail: SymbolDetail };
const keyOf = (p: P): BlockItemSymbol => ({ typeId: p.typeId, detail: p.detail });

export const itemTypeEditSymbol = defineCommand<P>({
  name: 'itemType.editSymbol',
  label: 'Upravit značku v Editoru 2D',
  description:
    'Připraví půdorysnou značku typu předmětu (podrobnost detail) ke kreslení v okně Editoru 2D: blok účelu ' +
    'Značka typu předmětu (mm modelu; x po šířce od levého kraje, y od zad k čelu) s platnou značkou ' +
    'a podkladem těles (pomocné čáry, neukládají se). Pak app.editor {open: "editor2d", blockId} a draft.* ' +
    's blockId, nakonec itemType.applySymbol. Vrátí id bloku v created.',
  group: GROUP,
  params: PARAMS,
  run(model, p, ctx) {
    const t = itemTypeOf(model, p.typeId);
    const k = keyOf(p);
    const had = symbolBlockOf(model, k);
    const blk: Block2D = had ?? {
      id: ctx.newId(),
      name: freeBlockName(model, `Značka ${t.name} – ${DETAIL_NAMES[k.detail]}`),
      purpose: 'itemSymbol',
      units: 'model',
      base: { x: 0, y: 0 },
      itemSymbol: k,
    };
    const m = drawSymbol(had ? model : putBlock2D(model, blk), blk.id, t, k, ctx);
    return { model: m, ...(!had && { created: [blk.id] }) };
  },
});

export const itemTypeApplySymbol = defineCommand<P>({
  name: 'itemType.applySymbol',
  label: 'Použít značku z Editoru 2D',
  description:
    'Uloží kresbu bloku značky (itemType.editSymbol) jako vlastní půdorysnou značku typu pro podrobnost: čáry ' +
    'a řetězové čáry → čáry (role z role kresby, čárkovaná = zakrytá), oblouky a kružnice → oblouky, šrafa → ' +
    'výplň; pomocné čáry, texty a kóty se neukládají. Hotovo v okně to spustí samo.',
  group: GROUP,
  params: PARAMS,
  run(model, p) {
    const t = itemTypeOf(model, p.typeId);
    const b =
      symbolBlockOf(model, keyOf(p)) ??
      fail('invalid', 'Značka nemá kresbu v Editoru 2D (itemType.editSymbol)');
    const shapes = draftsSymbol(paperDrafts(model, 'block', b.id));
    if (!shapes.length) fail('invalid', 'Kresba značky je prázdná – nakresli aspoň jednu čáru');
    checkShapes(shapes);
    const now = typeSymbol(t, p.detail, model);
    return {
      model: putItemType(model, withSymbol(t, p.detail, { width: now.width, depth: now.depth, shapes })),
    };
  },
});
