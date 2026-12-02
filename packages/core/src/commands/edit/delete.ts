// Příkaz: smazat výběr najednou (pravidla-interakce, kóty 12): vybrané stěny, otvory i kóty jedním krokem.
import type { Id } from '../../ids/index.ts';
import { omitIds, removeDimensions, removeRooms, removeSlabOpenings } from '../../model/update.ts';
import { sectionOf } from '../section/section.ts';
import { anyLevelDimOf, removeLevelDims } from '../level-dim/level-dim.ts';
import { roomOf } from '../room/room.ts';
import { slabOpeningOf } from '../slab-opening/edit.ts';
import { deleteElements, deleteOpenings } from '../../rules/delete.ts';
import { openingOf } from '../opening/shared.ts';
import { slabOf } from '../slab/shared.ts';
import { roofOf } from '../roof/shared.ts';
import { beamOf } from '../beam/shared.ts';
import { dimensionOf, wallOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { draftOf } from '../draft/shared.ts';
import { pruneDraftDims } from '../draft/prune.ts';

const IDS = { type: 'array', items: S.id } as JsonSchema;

export const selectionDelete = defineCommand<{
  wallIds?: Id[];
  dimensionIds?: Id[];
  openingIds?: Id[];
  slabIds?: Id[];
  roofIds?: Id[];
  beamIds?: Id[];
  stairIds?: Id[];
  railingIds?: Id[];
  slabOpeningIds?: Id[];
  roomIds?: Id[];
  sectionIds?: Id[];
  levelDimIds?: Id[];
  draftIds?: Id[];
}>({
  name: 'selection.delete',
  label: 'Smazat vybrané',
  description:
    'Smaže vybrané stěny (i s jejich otvory, kótami a napojeními), desky (i s otvory jen v nich), střechy (roofIds), trámy krovu (beamIds), schodiště (stairIds), zábradlí (railingIds), ' +
    'vybrané otvory ve stěnách (openingIds) a v deskách (slabOpeningIds), místnosti (roomIds), řezy ' +
    '(sectionIds), výškové kóty v řezech i půdorysu, kóty a popisy skladby v řezu (levelDimIds), 2D kresbu (draftIds) a kóty jedním krokem.',
  group: 'Úpravy',
  shortcut: 'Delete',
  params: S.object(
    {
      wallIds: IDS,
      dimensionIds: IDS,
      openingIds: IDS,
      slabIds: IDS,
      roofIds: IDS,
      beamIds: IDS,
      stairIds: IDS,
      railingIds: IDS,
      slabOpeningIds: IDS,
      roomIds: IDS,
      sectionIds: IDS,
      levelDimIds: IDS,
      draftIds: IDS,
    },
    [],
  ),
  run(model, p) {
    const walls = p.wallIds ?? [];
    const dims = p.dimensionIds ?? [];
    const ops = p.openingIds ?? [];
    const slabs = p.slabIds ?? [];
    const roofs = p.roofIds ?? [];
    const beams = p.beamIds ?? [];
    const stairs = p.stairIds ?? [];
    const rails = p.railingIds ?? [];
    const holes = p.slabOpeningIds ?? [];
    const rooms = p.roomIds ?? [];
    const secs = p.sectionIds ?? [];
    const lds = p.levelDimIds ?? [];
    const drafts = p.draftIds ?? [];
    const all = [walls, dims, ops, slabs, roofs, beams, stairs, rails, holes, rooms, secs, lds, drafts];
    if (all.every((l) => !l.length)) fail('invalid', 'Nic není vybráno');
    holes.forEach((id) => slabOpeningOf(model, id));
    walls.forEach((id) => wallOf(model, id));
    dims.forEach((id) => dimensionOf(model, id));
    ops.forEach((id) => openingOf(model, id));
    slabs.forEach((id) => slabOf(model, id));
    roofs.forEach((id) => roofOf(model, id));
    beams.forEach((id) => beamOf(model, id));
    stairs.forEach((id) => model.stairs[id] ?? fail('not-found', `Schodiště ${id} neexistuje`));
    rails.forEach((id) => model.railings[id] ?? fail('not-found', `Zábradlí ${id} neexistuje`));
    rooms.forEach((id) => roomOf(model, id));
    secs.forEach((id) => sectionOf(model, id));
    lds.forEach((id) => anyLevelDimOf(model, id));
    if (drafts.some((id) => draftOf(model, id).locked)) fail('lock-violation', '2D kresba je zamčená');
    const m = deleteOpenings(
      removeSlabOpenings(removeDimensions(removeRooms(model, rooms), dims), holes),
      ops.filter((id) => model.openings[id]),
    );
    const done = deleteElements(m, [...walls, ...slabs, ...roofs, ...beams]);
    const cut = { ...removeLevelDims(done, lds), drafts: omitIds(done.drafts, drafts) };
    const out = drafts.length ? pruneDraftDims(cut) : cut;
    const gone = stairs.length ? { ...out, stairs: omitIds(out.stairs, stairs) } : out;
    const left = rails.length ? { ...gone, railings: omitIds(gone.railings, rails) } : gone;
    return { model: secs.length ? { ...left, sections: omitIds(left.sections, secs) } : left };
  },
});
