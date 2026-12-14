// Vlastní knihovna skříní mimo projekt (docs/STAV-nabytek-knihovna.md; základ 21 typ = kopie s odkazem na
// knihovnu). Knihovna není v modelu: příkazy dostanou položku jako parametr (obsah souboru .bimskr, jako
// balíček u clipboard.paste); zapsat ji do knihovny umí aplikace (dotaz cabinetLibrary.pack + úložiště).
import { parseCabinetEntry } from '../../cabinet-library/file.ts';
import { libraryLink, placeEntry, updateFromEntry } from '../../cabinet-library/place.ts';
import { CABINET_ENTRY_FORMAT, type CabinetEntry } from '../../cabinet-library/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { storeyOf, wallOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

const ENTRY_SCHEMA: JsonSchema = {
  type: 'object',
  description: `položka knihovny skříní (obsah souboru .bimskr, format „${CABINET_ENTRY_FORMAT}“)`,
};

function entryOf(input: unknown): CabinetEntry {
  const r = parseCabinetEntry(input);
  return r.ok ? r.entry : fail('invalid-params', r.error);
}

export const cabinetLibrarySave = defineCommand<{
  cabinetId: Id;
  itemId: string;
  name: string;
  version: number;
}>({
  name: 'cabinetLibrary.save',
  label: 'Uložit do knihovny skříní',
  description:
    'Po uložení skříně cabinetId do vlastní knihovny skříní (mimo projekt; obsah položky dá dotaz ' +
    'cabinetLibrary.pack) zapíše skříni odkaz na položku itemId s názvem name a verzí version – info box pak ' +
    'ukáže „Z knihovny“ a nabídne Aktualizovat z knihovny. Tělo skříně se nemění.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      itemId: { type: 'string', description: 'id položky v knihovně skříní' },
      name: { type: 'string', description: 'název položky v knihovně' },
      version: S.number('verze položky (1, 2…)', { minimum: 1 }),
    },
    ['cabinetId', 'itemId', 'name', 'version'],
  ),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    if (!p.itemId.trim() || !p.name.trim()) fail('invalid-params', 'itemId a name nesmí být prázdné');
    const link = libraryLink({ id: p.itemId, name: p.name.trim(), version: Math.round(p.version) });
    return { model: putCabinet(model, { ...c, library: link }) };
  },
});

interface PlaceParams {
  entry: unknown;
  storeyId?: Id;
  point: Vec2;
  angle?: number;
  wallId?: Id;
  status?: Status;
}

export const cabinetLibraryPlace = defineCommand<PlaceParams>({
  name: 'cabinetLibrary.place',
  label: 'Vložit skříň z knihovny',
  description:
    'Vloží skříň z vlastní knihovny skříní (entry = položka .bimskr) i se spotřebiči v přihrádkách: volně ' +
    'levým předním rohem v bodě point s natočením angle (storeyId), nebo zády ke stěně wallId (point = střed ' +
    'šířky). Typy spotřebičů a materiály se zkopírují; stejný název s jiným obsahem = „Název (2)“. Výška nad ' +
    'podlahou podle knihovny. Skříň dostane odkaz na položku (Aktualizovat z knihovny). Vrací id skříně první.',
  group: GROUP,
  params: S.object(
    {
      entry: ENTRY_SCHEMA,
      storeyId: { ...S.id, description: 'podlaží (bez wallId povinné)' },
      point: S.point,
      angle: S.number('natočení šířky skříně (°), výchozí 0'),
      wallId: { ...S.id, description: 'stěna, ke které skříň přiléhá zády' },
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
    },
    ['entry', 'point'],
  ),
  examples: [
    { entry: { format: CABINET_ENTRY_FORMAT }, storeyId: 'STOREY_ID', point: { x: 0, y: 0 } },
    { entry: { format: CABINET_ENTRY_FORMAT }, wallId: 'WALL_ID', point: { x: 2000, y: 100 } },
  ],
  run(model, p, ctx) {
    const e = entryOf(p.entry);
    const wall = p.wallId ? wallOf(model, p.wallId) : undefined;
    const storeyId = wall ? wall.storeyId : p.storeyId;
    if (!storeyId) fail('invalid-params', 'storeyId: skříň mimo stěnu potřebuje podlaží');
    storeyOf(model, storeyId);
    const where = {
      storeyId,
      point: p.point,
      ...(p.angle !== undefined && { angle: p.angle }),
      ...(wall && { wall }),
      ...(p.status && { status: p.status }),
    };
    return placeEntry(model, e.package, e, where, ctx);
  },
});

export const cabinetLibraryUpdate = defineCommand<{ cabinetId: Id; entry: unknown }>({
  name: 'cabinetLibrary.update',
  label: 'Aktualizovat z knihovny',
  description:
    'Nahradí skříň cabinetId verzí z knihovny skříní (entry = položka .bimskr, obvykle ta, na kterou skříň ' +
    'odkazuje): korpus, dílce, přihrádky, čela, kování, materiály rolí a spotřebiče v přihrádkách. Poloha, ' +
    'natočení, výška nad podlahou, podlaží, označení a stav zůstanou. Jeden krok Zpět.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, entry: ENTRY_SCHEMA }, ['cabinetId', 'entry']),
  examples: [{ cabinetId: 'CABINET_ID', entry: { format: CABINET_ENTRY_FORMAT } }],
  run(model, p, ctx) {
    cabinetOf(model, p.cabinetId);
    const e = entryOf(p.entry);
    return updateFromEntry(model, p.cabinetId, e.package, e, ctx);
  },
});
