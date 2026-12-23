// Dráha ohýbané desky v okně Editoru 2D (atyp A3d, navrh-atyp-a3d kap. 4): stejný blok Dráha lišty jako
// u profilového dílce A3b (mm půdorysu, x doprava, y dozadu = nahoru v pohledu shora). editBentPath připraví
// blok s platnou dráhou, Hotovo spustí applyBentPath (jeden krok Zpět); nová kresba zruší vazbu na obrys.
import { pathBlockCheck, pathBlockUses } from '../../cabinet/part-path-block.ts';
import type { Block2D } from '../../block/types.ts';
import { freeBlockName, putBlock2D } from '../block/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { bentIn, checkedBent, withBent } from './bent-boards.ts';
import { storedOf, withStored } from '../../cabinet/stored-path.ts';
import { drawPath } from './profile-path.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';
import { bentPath, type BentBoard } from '../../cabinet/bent-board.ts';
import type { Cabinet } from '../../cabinet/types.ts';

type Ref = { cabinetId: string; id: string };

const putBent = (c: Cabinet, b: BentBoard) =>
  withBent(
    c,
    (c.bentBoards ?? []).map((x) => (x.id === b.id ? b : x)),
  );

export const cabinetEditBentPath = defineCommand<Ref>({
  name: 'cabinet.editBentPath',
  label: 'Nakreslit dráhu desky',
  description:
    'Připraví dráhu ohýbané desky ke kreslení v okně Editoru 2D: blok účelu Dráha lišty (mm půdorysu skříně, ' +
    'x doprava, y dozadu) s platnou dráhou (i podle obrysu). Pak app.editor {open: "editor2d", blockId}, ' +
    'draft.* s blockId, nakonec cabinet.applyBentPath. Vrátí id nového bloku.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, id: { type: 'string' } }, ['cabinetId', 'id']),
  run(model, p, ctx) {
    const c = cabinetOf(model, p.cabinetId);
    const b = bentIn(c, p.id);
    // Kreslí se živá dráha (i podle obrysu dílce).
    const live = storedOf(bentPath(c, b));
    const id = b.pathBlockId;
    if (id && model.blocks?.[id] && pathBlockUses(model, id) === 1) {
      const r = pathBlockCheck(model, id);
      const same = r?.ok && JSON.stringify(storedOf(r.path)) === JSON.stringify(live);
      return { model: same ? model : drawPath(model, id, live, ctx) };
    }
    const blk: Block2D = {
      id: ctx.newId(),
      name: freeBlockName(model, `Dráha ${c.mark || c.name} – ${b.name}`),
      purpose: 'profilePath',
      units: 'model',
      base: { x: 0, y: 0 },
    };
    const m = putCabinet(putBlock2D(model, blk), putBent(c, { ...b, pathBlockId: blk.id }));
    return { model: drawPath(m, blk.id, live, ctx), created: [blk.id] };
  },
});

export const cabinetApplyBentPath = defineCommand<Ref>({
  name: 'cabinet.applyBentPath',
  label: 'Použít dráhu desky',
  description:
    'Uloží dráhu ohýbané desky z kresby jejího bloku (jeden navazující tah); změněná kresba zruší vazbu na obrys ' +
    'dílce, nezměněná ji nechá. ' +
    'Chyba vrátí hlášku s místem a deska se nezmění. Hotovo v okně to spustí samo.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, id: { type: 'string' } }, ['cabinetId', 'id']),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const b = bentIn(c, p.id);
    if (!b.pathBlockId) fail('invalid', `Deska ${b.name} nemá kresbu dráhy (cabinet.editBentPath)`);
    const r = pathBlockCheck(model, b.pathBlockId);
    if (!r?.ok) fail('invalid', (r?.issues ?? []).map((i) => i.message).join('; '));
    const drawn = storedOf(r.path);
    // Hotovo bez úpravy nechá živou vazbu na obrys dílce (porovnání stejně jako v editBentPath).
    if (b.follow && JSON.stringify(drawn) === JSON.stringify(storedOf(bentPath(c, b)))) return { model };
    return { model: putCabinet(model, putBent(c, checkedBent(c, withStored(b, drawn)))) };
  },
});
