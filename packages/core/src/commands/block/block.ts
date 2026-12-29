// Příkazy bloku Editoru 2D (ED2; návrh Editor 2D -2, části 3 a 5): nový blok, vlastnosti, kopie, smazání
// a bod vložení. Kresba bloku se kreslí obyčejnými příkazy 2D kresby (draft.create › blockId) – jedno jádro.
import type { Block2D, BlockPurpose, BlockUnits, SymbolDirection } from '../../block/types.ts';
import { bakeDim, relinkCopies } from '../../drafting/dim2d-live.ts';
import { translateShape } from '../../drafting/transform.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { copyBlockDims } from '../../sheet/block-dims.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { profileOfBlock } from '../../profile/block.ts';
import { outlineBlockUses } from '../../cabinet/board-outline-block.ts';
import { pathBlockUses } from '../../cabinet/part-path-block.ts';
import { fail } from '../types.ts';
import { blockOf2D, detachedShape, freeBlockName, NAME, PURPOSE, putBlock2D, UNITS } from './shared.ts';
import { CATEGORY, DIRECTION, symbolFields } from './symbol-fields.ts';
import { symbolUses } from '../symbol/shared.ts';

/** Blok profilu mění jen příkazy profile.* (ED5, Rozhodl Code 52): kopie a smazání jdou s profilem. */
function notProfile(m: Model, b: Block2D, what: string) {
  const p = profileOfBlock(m, b.id);
  if (p) fail('invalid', `Blok „${b.name}“ je kresba profilu „${p.name}“ – ${what}`);
  // Obrys dílce (A3b): účel, jednotky a kopii hlídá dílec; smazat jde jen blok, který už žádný dílec nemá.
  if (outlineBlockUses(m, b.id))
    fail(
      'invalid',
      `Blok „${b.name}“ je kresba obrysu dílce skříně – uprav ho tlačítkem Upravit v Editoru 2D u dílce`,
    );
  if (pathBlockUses(m, b.id))
    fail('invalid', `Blok „${b.name}“ je kresba dráhy lišty skříně – mění ho Nakreslit dráhu`);
}

export const blockCreate = defineCommand<{
  name?: string;
  purpose?: BlockPurpose;
  units?: BlockUnits;
  base?: Vec2;
  category?: Id;
  direction?: SymbolDirection;
}>({
  name: 'block.create',
  label: 'Nový blok 2D',
  description:
    'Založí prázdný blok Editoru 2D (AutoCAD BLOCK): name (výchozí „Symbol“), purpose (symbol), units ' +
    '(paper = mm na papíře, výchozí; model = mm skutečnosti), base = bod vložení (výchozí 0, 0). Kresbu do něj ' +
    'přidá draft.create › blockId, kóty block.addDim. Značka: category (kategorie značek, výchozí Vlastní ' +
    'podle units), direction (top = shora, elevation = pohled). Vrátí id bloku.',
  group: 'Editor 2D',
  params: S.object(
    { name: NAME, purpose: PURPOSE, units: UNITS, base: S.point, category: CATEGORY, direction: DIRECTION },
    [],
  ),
  examples: [{ name: 'Šipka severu', purpose: 'symbol', units: 'paper' }],
  run(model, p, ctx) {
    const b: Block2D = {
      id: ctx.newId(),
      name: freeBlockName(model, p.name?.trim() || 'Symbol'),
      purpose: p.purpose ?? 'symbol',
      units: p.units ?? 'paper',
      base: p.base ?? { x: 0, y: 0 },
    };
    return { model: putBlock2D(model, { ...b, ...symbolFields(model, b, p) }), created: [b.id] };
  },
});

export const blockUpdate = defineCommand<{
  blockId: Id;
  name?: string;
  purpose?: BlockPurpose;
  units?: BlockUnits;
  category?: Id;
  direction?: SymbolDirection;
}>({
  name: 'block.update',
  label: 'Upravit blok 2D',
  description:
    'Změní název, účel, jednotky, u značky kategorii (category) a směr (direction) bloku Editoru 2D. Kresba zůstane.',
  group: 'Editor 2D',
  params: S.object(
    { blockId: S.id, name: NAME, purpose: PURPOSE, units: UNITS, category: CATEGORY, direction: DIRECTION },
    ['blockId'],
  ),
  run(model, p) {
    const b = blockOf2D(model, p.blockId);
    if (p.purpose && p.purpose !== b.purpose) notProfile(model, b, 'účel nejde změnit');
    if (p.units && p.units !== b.units) notProfile(model, b, 'kreslí se v mm modelu');
    if (p.purpose && p.purpose !== b.purpose && symbolUses(model, b.id))
      fail('invalid', `Značka „${b.name}“ je vložená – účel nejde změnit, dokud ji něco používá`);
    if (p.name !== undefined && p.name.trim() !== b.name)
      notProfile(model, b, 'přejmenuj profil (profile.update)');
    const name = p.name?.trim();
    const renamed = name && name !== b.name ? { name: freeBlockName(model, name) } : {};
    const rest = Object.fromEntries(
      Object.entries({ purpose: p.purpose, units: p.units }).filter(([, v]) => v !== undefined),
    );
    const next = { ...b, ...rest, ...renamed };
    return { model: putBlock2D(model, { ...next, ...symbolFields(model, next, p, b) }) };
  },
});

export const blockSetBase = defineCommand<{ blockId: Id; point: Vec2 }>({
  name: 'block.setBase',
  label: 'Bod vložení bloku',
  description:
    'Přesune bod vložení bloku Editoru 2D (mm bloku): bod, kterým se symbol vkládá do pohledu (AutoCAD BASE). ' +
    'Kresba stojí, kóty k bodu vložení se přepočítají.',
  group: 'Editor 2D',
  params: S.object({ blockId: S.id, point: S.point }, ['blockId', 'point']),
  run(model, p) {
    const b = blockOf2D(model, p.blockId);
    return { model: putBlock2D(model, { ...b, base: { x: p.point.x, y: p.point.y } }) };
  },
});

/** Kresba bloku zkopírovaná do jiného bloku (posunutá o `by`); vrací model a mapu starých id na nová. */
export function copyBlockDrafts(
  m: Model,
  from: Id,
  to: Id,
  newId: () => string,
  by: Vec2 = { x: 0, y: 0 },
): { model: Model; ids: Map<string, string> } {
  const ids = new Map<string, string>();
  const drafts = { ...m.drafts };
  const copies = paperDrafts(m, 'block', from).map((src) => {
    const d = bakeDim(m, src);
    const id = newId();
    ids.set(d.id, id);
    const shape = detachedShape(by.x || by.y ? translateShape(d.shape, by) : d.shape);
    return { ...d, id, owner: { kind: 'block' as const, blockId: to }, shape, locked: false };
  });
  // Kóty 2D v kopii měří kopii, ne původní blok (kontrola rozdílu ED3/ED4).
  for (const c of relinkCopies(copies, ids)) drafts[c.id] = c;
  return { model: { ...m, drafts }, ids };
}

/** Kopie bloku i s kresbou a kótami pod volným jménem (block.duplicate, profile.duplicate). */
export function duplicateBlock(model: Model, src: Block2D, name: string, newId: () => string) {
  const id = newId();
  const copy = copyBlockDrafts(model, src.id, id, newId);
  const dims = copyBlockDims(src.dims, copy.ids, newId);
  const b: Block2D = { ...src, id, name: freeBlockName(model, name), ...(src.dims && { dims }) };
  return { model: putBlock2D(copy.model, b), created: [id, ...copy.ids.values()] };
}

/** Model bez bloku a jeho kresby (block.delete, profile.delete). */
export function removeBlock(model: Model, id: Id): Model {
  const own = paperDrafts(model, 'block', id).map((d) => d.id);
  const { [id]: _gone, ...blocks } = model.blocks;
  return { ...model, blocks, drafts: omitIds(model.drafts, own) };
}

export const blockDuplicate = defineCommand<{ blockId: Id; name?: string }>({
  name: 'block.duplicate',
  label: 'Duplikovat blok 2D',
  description:
    'Kopie bloku Editoru 2D i s kresbou a kótami („Duplikovat a upravit“ pro odlišnou variantu). Vrátí id kopie.',
  group: 'Editor 2D',
  params: S.object({ blockId: S.id, name: NAME }, ['blockId']),
  run(model, p, ctx) {
    const src = blockOf2D(model, p.blockId);
    notProfile(model, src, 'kopii udělá profile.duplicate');
    return duplicateBlock(model, src, p.name?.trim() || `${src.name} – kopie`, ctx.newId);
  },
});

export const blockDelete = defineCommand<{ blockId: Id }>({
  name: 'block.delete',
  label: 'Smazat blok 2D',
  description: 'Smaže blok Editoru 2D i s jeho kresbou a kótami.',
  group: 'Editor 2D',
  params: S.object({ blockId: S.id }, ['blockId']),
  run(model, p) {
    const b = blockOf2D(model, p.blockId);
    notProfile(model, b, 'smaže se s profilem (profile.delete)');
    const uses = symbolUses(model, b.id);
    if (uses)
      fail('invalid', `Značka „${b.name}“ je vložená ${uses}× – nejdřív smaž nebo rozlož její výskyty`);
    return { model: removeBlock(model, b.id) };
  },
});
