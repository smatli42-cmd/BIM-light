// Knihovna Moje atypy (navrh-atyp-nabytek-2 3.13, A5b; základ 21 typ = kopie s odkazem na knihovnu). Položky nese
// projekt (atyp-library/project.ts) a drží je i prohlížeč: příkazy berou položku z projektu podle itemId, nebo
// jako parametr entry (obsah souboru .json, jako balíček u clipboard.paste).
import { withContentHash } from '../../atyp-library/content-hash.ts';
import { parseAtypEntry } from '../../atyp-library/file.ts';
import { atypKindOf } from '../../atyp-library/pack.ts';
import { placeAssembly, updateAssembly } from '../../atyp-library/place-assembly.ts';
import { placeAtyp, updateAtyp } from '../../atyp-library/place-atyp.ts';
import { entryOfItem } from '../../atyp-library/project.ts';
import { ATYP_ENTRY_FORMAT, type AtypEntry } from '../../atyp-library/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { belowRoof } from '../cabinet/put-new.ts';
import { atypLibraryAdd, atypLibraryEdit } from './atyp-project.ts';
import { atypLibrarySave } from './atyp-save.ts';
import { storeyOf, wallOf } from '../lookup.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';

const GROUP = 'Nábytek';

export const ATYP_ENTRY_SCHEMA: JsonSchema = {
  type: 'object',
  description: `položka knihovny Moje atypy (obsah souboru .json, format „${ATYP_ENTRY_FORMAT}“)`,
};

const ITEM_ID: JsonSchema = {
  type: 'string',
  description: 'id položky Moje atypy uložené v projektu (dotaz atypLibrary.list), místo entry',
};

interface EntryInput {
  entry?: unknown;
  itemId?: string;
}

function entryOf(m: Model, p: EntryInput): AtypEntry {
  if ((p.entry === undefined) === !p.itemId) fail('invalid-params', 'Zadej entry, nebo itemId');
  const own = p.itemId ? m.atypLibrary[p.itemId] : undefined;
  if (p.itemId && !own) fail('not-found', `Položka ${p.itemId} v projektu není`);
  const r = own ? entryOfItem(own) : parseAtypEntry(p.entry);
  return r.ok ? r.entry : fail('invalid-params', r.error);
}

/** Atyp nebo sestava s id; vrací druh. */
function targetOf(m: Model, id: Id): 'atyp' | 'sestava' {
  if (m.cabinets[id]) return 'atyp';
  if (m.furnitureAssemblies[id]) return 'sestava';
  return fail('not-found', `Atyp ani sestava ${id} neexistuje`);
}

interface PlaceParams extends EntryInput {
  storeyId?: Id;
  point: Vec2;
  rotation?: number;
  elevation?: number;
  wallId?: Id;
  status?: Status;
}

export const atypLibraryPlace = defineCommand<PlaceParams>({
  name: 'atypLibrary.place',
  label: 'Vložit z Moje atypy',
  description:
    'Vloží položku Moje atypy (itemId = uložená v projektu, nebo entry = obsah souboru .json) jako celek. Atyp: levým předním rohem ' +
    'v bodě point s natočením rotation (°) na podlaží storeyId, nebo zády ke stěně wallId (point = střed ' +
    'šířky); spotřebiče v přihrádkách jdou s ním. Sestava: střed obálky v bodě point, natočení rotation; ' +
    'členové, společné díly, pracovní deska a spotřebiče. Typy, profily a styly čel se zkopírují (stejný ' +
    'název s jiným obsahem = „Název (2)“), označení nové podle projektu. Vrací id atypu / sestavy první.',
  group: GROUP,
  params: S.object(
    {
      entry: ATYP_ENTRY_SCHEMA,
      itemId: ITEM_ID,
      storeyId: { ...S.id, description: 'podlaží (bez wallId povinné)' },
      point: S.point,
      rotation: S.number('natočení (°), výchozí 0'),
      elevation: S.number('výška nad podlahou navíc k uložené (mm), výchozí 0'),
      wallId: { ...S.id, description: 'stěna, ke které atyp přiléhá zády (jen atyp, ne sestava)' },
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
    },
    ['point'],
  ),
  examples: [
    { itemId: 'ITEM_ID', storeyId: 'STOREY_ID', point: { x: 0, y: 0 } },
    { entry: { format: ATYP_ENTRY_FORMAT }, storeyId: 'STOREY_ID', point: { x: 0, y: 0 } },
    {
      entry: { format: ATYP_ENTRY_FORMAT },
      storeyId: 'STOREY_ID',
      point: { x: 2000, y: 1500 },
      rotation: 90,
    },
  ],
  run(model, p, ctx) {
    const e = entryOf(model, p);
    const wall = p.wallId ? wallOf(model, p.wallId) : undefined;
    if (wall && e.kind === 'assembly') fail('invalid-params', 'wallId: sestava se ke stěně nevkládá');
    const storeyId = wall ? wall.storeyId : p.storeyId;
    if (!storeyId) fail('invalid-params', 'storeyId: vložení mimo stěnu potřebuje podlaží');
    storeyOf(model, storeyId);
    const where = {
      storeyId,
      point: p.point,
      ...(p.rotation !== undefined && { rotation: p.rotation }),
      ...(p.elevation && { lift: p.elevation }),
      ...(p.status && { status: p.status }),
    };
    const r =
      e.kind === 'assembly'
        ? placeAssembly(model, e.package, e, where, ctx)
        : placeAtyp(model, e.package, e, { ...where, ...(wall && { wall }) }, ctx);
    const first = r.created[0];
    belowRoof(r.model, r.created);
    return first ? { ...r, model: withContentHash(r.model, first) } : r;
  },
});

function updateOne(model: Model, id: Id, e: AtypEntry, ctx: CommandContext) {
  const target = targetOf(model, id);
  const c = model.cabinets[id];
  const kind = target === 'sestava' ? 'assembly' : c && atypKindOf(c);
  if (e.kind !== kind) fail('invalid-params', `entry: položka „${e.name}“ je jiného druhu než prvek ${id}`);
  const r =
    target === 'sestava'
      ? updateAssembly(model, id, e.package, e, ctx)
      : updateAtyp(model, id, e.package, e, ctx);
  return { ...r, model: withContentHash(r.model, id) };
}

export const atypLibraryUpdate = defineCommand<EntryInput & { id?: Id; ids?: Id[] }>({
  name: 'atypLibrary.update',
  label: 'Aktualizovat z knihovny',
  description:
    'Nahradí atyp nebo sestavu id (nebo víc kopií ids najednou – hromadná aktualizace z dialogu Co se ' +
    'změní) verzí z Moje atypy (itemId = položka v projektu, nebo entry = položka .json, obvykle ta, na kterou odkazuje; stejná ' +
    'verze = Vrátit podle knihovny). Atyp: tělo a spotřebiče v přihrádkách; sestava: členové, společné ' +
    'díly, pracovní deska a spotřebiče vcelku (první člen dosedne na místo starého). Poloha, natočení, ' +
    'podlaží, označení, stav a varianta zůstanou; kóty na zmizelé kusy zmizí. Druh položky musí sedět. ' +
    'Jeden krok Zpět.',
  group: GROUP,
  params: S.object(
    {
      id: S.id,
      ids: { type: 'array', items: S.id, description: 'víc kopií najednou (místo id)' },
      entry: ATYP_ENTRY_SCHEMA,
      itemId: ITEM_ID,
    },
    [],
  ),
  examples: [
    { id: 'ASSEMBLY_ID', entry: { format: ATYP_ENTRY_FORMAT } },
    { ids: ['CABINET_ID', 'CABINET_ID_2'], entry: { format: ATYP_ENTRY_FORMAT } },
  ],
  run(model, p, ctx) {
    const ids = [...new Set([...(p.id ? [p.id] : []), ...(p.ids ?? [])])];
    if (!ids.length) fail('invalid-params', 'id nebo ids: chybí prvek k aktualizaci');
    const e = entryOf(model, p);
    let m = model;
    const created: Id[] = [];
    for (const id of ids) {
      const r = updateOne(m, id, e, ctx);
      m = r.model;
      created.push(...r.created);
    }
    return { model: m, created };
  },
});

export const atypLibraryUnlink = defineCommand<{ id: Id }>({
  name: 'atypLibrary.unlink',
  label: 'Odpojit od knihovny',
  description:
    'Zruší odkaz atypu nebo sestavy id na položku knihovny Moje atypy (stav „V knihovně už není“ › ' +
    'Odpojit). Kus zůstane beze změny, jen přestane hlásit stav knihovny. Jeden krok Zpět.',
  group: GROUP,
  params: S.object({ id: S.id }, ['id']),
  examples: [{ id: 'CABINET_ID' }],
  run(model, p) {
    const c = model.cabinets[p.id];
    if (targetOf(model, p.id) === 'atyp' && c) {
      const { library: _l, ...rest } = c;
      return { model: { ...model, cabinets: { ...model.cabinets, [p.id]: rest } } };
    }
    const a = model.furnitureAssemblies[p.id];
    if (!a) return fail('not-found', `Sestava ${p.id} neexistuje`);
    const { library: _l, ...rest } = a;
    return { model: { ...model, furnitureAssemblies: { ...model.furnitureAssemblies, [p.id]: rest } } };
  },
});

export const ATYP_LIBRARY_COMMANDS = [
  atypLibrarySave,
  atypLibraryAdd,
  atypLibraryEdit,
  atypLibraryPlace,
  atypLibraryUpdate,
  atypLibraryUnlink,
] as const;
