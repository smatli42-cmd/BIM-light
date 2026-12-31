// Příkaz: smazat výběr najednou (pravidla-interakce, kóty 12): vybrané stěny, otvory i kóty jedním krokem.
// Parametry jsou klíče výběru `SELECTION_KEYS` (stejné jako přesun, kopie a výběr rámečkem, revize 06-4).
import type { Id } from '../../ids/index.ts';
import { dropRoomDims } from '../../fixture/dim-plan.ts';
import { omitIds, removeDimensions, removeRooms, removeSlabOpenings } from '../../model/update.ts';
import { removeSections, sectionOf } from '../section/section.ts';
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
import { withoutCeilings } from '../ceiling/attic-fronts-off.ts';
import { draftOf } from '../draft/shared.ts';
import { electroOf } from '../electro/shared.ts';
import { drainOf } from '../flat-roof/drainage.ts';
import { PICK_KEYS, type PickKey } from '../../selection/keys.ts';
import type { Model } from '../../model/types.ts';
import { deleteDrafts } from '../draft/prune.ts';

const IDS = { type: 'array', items: S.id } as JsonSchema;
/** Klíče výběru rozhraní: `levelDimIds` = kóty a popisy v řezu (bere i výškové kóty půdorysu – starší volání). */
const KEYS = PICK_KEYS;
type DeleteKey = PickKey;
type Params = Partial<Record<DeleteKey, Id[]>>;

/** Kontrola, že prvek existuje – pro každý klíč výběru (nový klíč bez řádku neprojde překladem). */
const FOUND: Record<DeleteKey, (m: Model, id: Id) => unknown> = {
  slabOpeningIds: slabOpeningOf,
  wallIds: wallOf,
  dimensionIds: dimensionOf,
  openingIds: openingOf,
  slabIds: slabOf,
  roofIds: roofOf,
  beamIds: beamOf,
  stairIds: (m, id) => m.stairs[id] ?? fail('not-found', `Schodiště ${id} neexistuje`),
  railingIds: (m, id) => m.railings[id] ?? fail('not-found', `Zábradlí ${id} neexistuje`),
  cabinetIds: (m, id) => m.cabinets[id] ?? fail('not-found', `Skříň ${id} neexistuje`),
  itemIds: (m, id) => m.items[id] ?? fail('not-found', `Předmět ${id} neexistuje`),
  worktopIds: (m, id) => m.worktops[id] ?? fail('not-found', `Pracovní deska ${id} neexistuje`),
  footingIds: (m, id) => m.footings[id] ?? fail('not-found', `Základ ${id} neexistuje`),
  ceilingIds: (m, id) => m.ceilings[id] ?? fail('not-found', `Podhled ${id} neexistuje`),
  beamBoxIds: (m, id) => m.beamBoxes[id] ?? fail('not-found', `Kaslík ${id} neexistuje`),
  roomIds: roomOf,
  electroIds: electroOf,
  drainIds: drainOf,
  sectionIds: sectionOf,
  planLevelDimIds: anyLevelDimOf,
  levelDimIds: anyLevelDimOf,
  draftIds: draftOf,
  symbolIds: (m, id) => m.symbols?.[id] ?? fail('not-found', `Značka ${id} neexistuje`),
};

/** Druhy bez vlastních vazeb při mazání: záznam se jen vypustí ze své části modelu. */
type PlainPart =
  | 'symbols'
  | 'stairs'
  | 'railings'
  | 'cabinets'
  | 'items'
  | 'worktops'
  | 'footings'
  | 'beamBoxes'
  | 'electroElements'
  | 'drains';
const PLAIN: readonly (readonly [PlainPart, DeleteKey])[] = [
  ['stairs', 'stairIds'],
  ['railings', 'railingIds'],
  ['cabinets', 'cabinetIds'],
  ['items', 'itemIds'],
  ['worktops', 'worktopIds'],
  ['footings', 'footingIds'],
  ['beamBoxes', 'beamBoxIds'],
  ['electroElements', 'electroIds'],
  ['drains', 'drainIds'],
  ['symbols', 'symbolIds'],
];

export const selectionDelete = defineCommand<Params>({
  name: 'selection.delete',
  label: 'Smazat vybrané',
  description:
    'Smaže vybrané stěny (i s jejich otvory, kótami a napojeními), desky (i s otvory jen v nich), střechy (roofIds), trámy krovu (beamIds), schodiště (stairIds), zábradlí (railingIds), skříně (cabinetIds), předměty (itemIds), pracovní desky (worktopIds), základy (footingIds), podhledy (ceilingIds; v podkroví i s předstěnami, které založily), kaslíky na trám (beamBoxIds), ' +
    'vybrané otvory ve stěnách (openingIds) a v deskách (slabOpeningIds), místnosti (roomIds), elektro prvky (electroIds), vpusti (drainIds), řezy ' +
    '(sectionIds), výškové kóty půdorysu (planLevelDimIds), výškové kóty, kóty a popisy skladby v řezu (levelDimIds), 2D kresbu (draftIds) a kóty jedním krokem. ' +
    'Klíče jsou stejné jako u selection.move a selection.copy.',
  group: 'Úpravy',
  shortcut: 'Delete',
  params: S.object(Object.fromEntries(KEYS.map((k) => [k, IDS])), []),
  run(model, p) {
    const of = (k: DeleteKey): Id[] => p[k] ?? [];
    if (KEYS.every((k) => !of(k).length)) fail('invalid', 'Nic není vybráno');
    for (const k of Object.keys(FOUND) as DeleteKey[]) of(k).forEach((id) => FOUND[k](model, id));
    const drafts = of('draftIds');
    // Podhled v podkroví bere předstěny s sebou, dokud stojí střecha i stěny.
    const ceilings = withoutCeilings(model, of('ceilingIds'), of('wallIds'));
    const base = ceilings.model;
    const m = deleteOpenings(
      removeSlabOpenings(
        removeDimensions(removeRooms(dropRoomDims(base, of('roomIds')), of('roomIds')), of('dimensionIds')),
        of('slabOpeningIds'),
      ),
      of('openingIds').filter((id) => model.openings[id]),
    );
    const done = deleteElements(m, [...of('wallIds'), ...of('slabIds'), ...of('roofIds'), ...of('beamIds')]);
    const lds = [...of('levelDimIds'), ...of('planLevelDimIds')];
    const out = removeSections(deleteDrafts(removeLevelDims(done, lds), drafts), of('sectionIds'));
    const rest = PLAIN.reduce((acc, [part, key]) => omitPart(acc, part, of(key)), out);
    return { model: rest, notes: [...ceilings.notes] };
  },
});

function omitPart(m: Model, part: PlainPart, ids: Id[]): Model {
  const records: Readonly<Record<Id, unknown>> = m[part];
  return ids.length ? { ...m, [part]: omitIds(records, ids) } : m;
}
