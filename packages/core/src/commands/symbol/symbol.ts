// Příkazy značek 2D (návrh Značky 2D, kap. 6 a 12, Z1): vložit, upravit, nahradit a kopírovat do jiných míst.
// Kus odkazuje na blok účelu Značka; kreslí ho jen kreslič jeho vlastníka (podlaží, řez, výkres).
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { SymbolInstance } from '../../symbol/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  putSymbols,
  SYMBOL_OWNER_FIELDS,
  symbolBlock,
  symbolLayer,
  symbolOf,
  symbolOwner,
  type SymbolOwnerParams,
} from './shared.ts';

const IDS: JsonSchema = { type: 'array', items: S.id, description: 'id značek' };
const ANGLE = S.number('natočení (°, proti směru hodin)');
const MIRROR_H: JsonSchema = {
  type: 'boolean',
  description: 'zrcadlit vodorovně = podle svislé osy značky (místní x se obrátí; před natočením)',
};
const MIRROR_V: JsonSchema = {
  type: 'boolean',
  description:
    'zrcadlit svisle = podle vodorovné osy značky (místní y se obrátí; před natočením); jde s mirrorH',
};
const SCALE = S.number('poměr kusu (1 = jak je blok nakreslen)', { exclusiveMinimum: 0 });
const MASK: JsonSchema = {
  type: 'boolean',
  description: 'maskovací plocha: zakryje model pod značkou, ne anotace',
};

const ids = (p: { ids: Id[] }): Id[] => (p.ids.length ? p.ids : fail('invalid', 'Nic není vybráno'));

export const symbolPlace = defineCommand<
  SymbolOwnerParams & {
    blockId: Id;
    at: Vec2;
    angleDeg?: number;
    mirrorH?: boolean;
    mirrorV?: boolean;
    scale?: number;
    annotationLayerId?: Id;
    mask?: boolean;
  }
>({
  name: 'symbol.place',
  label: 'Vložit značku',
  description:
    'Vloží značku 2D (blok účelu Značka, dotaz block.list) do půdorysu podlaží (storeyId), řezu / pohledu ' +
    '(sectionId) nebo na výkres (sheetId); jinde se nekreslí, ani ve 3D. at = bod vložení (mm vlastníka), ' +
    'angleDeg, mirrorH / mirrorV (zrcadlení podle svislé / vodorovné osy značky), scale (poměr), annotationLayerId (výchozí: štafáž, vegetace a vozidla do skupiny ' +
    'Štafáž, ostatní jako 2D kresba), mask = maskovací plocha. Výkresová značka má stejnou velikost na papíře ' +
    'v každém měřítku, modelová je ve skutečné velikosti. Není ve výkazech ani v IFC. Vrátí id značky.',
  group: 'Anotace',
  params: S.object(
    {
      ...SYMBOL_OWNER_FIELDS,
      blockId: S.id,
      at: S.point,
      angleDeg: ANGLE,
      mirrorH: MIRROR_H,
      mirrorV: MIRROR_V,
      scale: SCALE,
      annotationLayerId: S.id,
      mask: MASK,
    },
    ['blockId', 'at'],
  ),
  examples: [{ storeyId: '<id podlaží>', blockId: '<id bloku>', at: { x: 2000, y: 1500 }, angleDeg: 0 }],
  run(model, p, ctx) {
    const b = symbolBlock(model, p.blockId);
    const owner = symbolOwner(model, p);
    const s: SymbolInstance = {
      id: ctx.newId(),
      blockId: b.id,
      owner,
      at: { x: p.at.x, y: p.at.y },
      angleDeg: p.angleDeg ?? 0,
      mirrorH: p.mirrorH ?? false,
      mirrorV: p.mirrorV ?? false,
      scale: p.scale ?? 1,
      annotationLayerId: symbolLayer(model, b, owner, p.annotationLayerId),
      ...(p.mask && { mask: true }),
    };
    return { model: putSymbols(model, [s]), created: [s.id] };
  },
});

export const symbolUpdate = defineCommand<{
  ids: Id[];
  angleDeg?: number;
  mirrorH?: boolean;
  mirrorV?: boolean;
  scale?: number;
  annotationLayerId?: Id;
  mask?: boolean;
  locked?: boolean;
}>({
  name: 'symbol.update',
  label: 'Upravit značku',
  description:
    'Upraví vložené značky: angleDeg, mirrorH / mirrorV (zrcadlení podle svislé / vodorovné osy značky, nezávislé), scale (poměr), annotationLayerId, mask (maskovací plocha), locked. ' +
    'Kresbu značky mění Editor 2D (blok) – pro všechny výskyty.',
  group: 'Anotace',
  params: S.object(
    {
      ids: IDS,
      angleDeg: ANGLE,
      mirrorH: MIRROR_H,
      mirrorV: MIRROR_V,
      scale: SCALE,
      annotationLayerId: S.id,
      mask: MASK,
      locked: { type: 'boolean' },
    },
    ['ids'],
  ),
  run(model, p) {
    const list = ids(p).map((id) => symbolOf(model, id));
    if (p.annotationLayerId && model.display.layers[p.annotationLayerId]?.kind !== 'annotation')
      fail('invalid', 'Skupina anotací neexistuje');
    const change = Object.fromEntries(
      Object.entries({
        angleDeg: p.angleDeg,
        mirrorH: p.mirrorH,
        mirrorV: p.mirrorV,
        scale: p.scale,
        annotationLayerId: p.annotationLayerId,
        mask: p.mask,
        locked: p.locked,
      }).filter(([, v]) => v !== undefined),
    );
    const onlyUnlock = Object.keys(change).every((k) => k === 'locked');
    if (!onlyUnlock && list.some((s) => s.locked && p.locked !== false))
      fail('lock-violation', 'Značka je zamčená');
    return {
      model: putSymbols(
        model,
        list.map((s) => ({ ...s, ...change })),
      ),
    };
  },
});

export const symbolReplace = defineCommand<{ ids: Id[]; blockId: Id }>({
  name: 'symbol.replace',
  label: 'Nahradit značku',
  description:
    'Nahradí vložené značky jinou značkou (blokem); poloha, natočení, poměr a skupina anotací zůstanou.',
  group: 'Anotace',
  params: S.object({ ids: IDS, blockId: S.id }, ['ids', 'blockId']),
  run(model, p) {
    const b = symbolBlock(model, p.blockId);
    const list = ids(p).map((id) => symbolOf(model, id));
    if (list.some((s) => s.locked)) fail('lock-violation', 'Značka je zamčená');
    return {
      model: putSymbols(
        model,
        list.map((s) => ({ ...s, blockId: b.id })),
      ),
    };
  },
});

const OWNERS: JsonSchema = {
  type: 'array',
  description: 'cíle: { storeyId } / { sectionId } / { sheetId }',
  items: S.object(SYMBOL_OWNER_FIELDS, []),
};

export const symbolCopyTo = defineCommand<{ ids: Id[]; owners: SymbolOwnerParams[] }>({
  name: 'symbol.copyTo',
  label: 'Kopírovat značku do…',
  description:
    'Kopíruje značky na stejné místo do jiných podlaží, řezů nebo výkresů (owners). Kopie jsou nezávislé kusy.',
  group: 'Anotace',
  params: S.object({ ids: IDS, owners: OWNERS }, ['ids', 'owners']),
  run(model, p, ctx) {
    const list = ids(p).map((id) => symbolOf(model, id));
    const owners = p.owners.map((o) => symbolOwner(model, o));
    if (!owners.length) fail('invalid-params', 'Chybí cíl kopie (owners)');
    const copies = owners.flatMap((owner) =>
      list.map((s) => ({ ...s, id: ctx.newId(), owner, locked: false })),
    );
    return { model: putSymbols(model, copies), created: copies.map((s) => s.id) };
  },
});
