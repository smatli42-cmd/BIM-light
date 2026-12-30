// Příkaz Duplikovat podlaží (správa podlaží, vzor Revit Duplicate / Archicad Kopírovat podlaží): nové podlaží
// stejné výšky se vloží nad vybrané a zkopírují se na něj prvky vybraného podlaží – stejné místo v půdorysu,
// výšky vůči podlaží stejné (služba přesunu a kopie K1 + převázání jako u kopie skupiny na podlaží).
// Kopie se dělá daleko mimo výkres a pak vrátí na místo, aby se nenapojila na originál.
import { FAR, retarget, returnFromFar } from '../../group/storeys.ts';
import { isExcluded } from '../../group/excluded.ts';
import type { Id } from '../../ids/index.ts';
import { isAutoStoreyName } from '../../model/storey-names.ts';
import type { Model } from '../../model/types.ts';
import { rulesFor } from '../../rules/cross-rules.ts';
import { selectionByKind, storeyItems } from '../../rules/items.ts';
import { copySelection, MOVERS, selectionSize } from '../../transform/registry.ts';
import { fitTops, spansOf } from '../../transform/storey-copy.ts';
import { relinkToStorey } from '../../transform/storey-relink.ts';
import type { SelectionKey } from '../../transform/types.ts';
import { storeyOf } from '../lookup.ts';
import { copiedRoomNumber, isAutoRoomNumber } from '../../room/copied-number.ts';
import { nextRoomNumber, storeyNumber } from '../../room/queries.ts';
import { S } from '../schema.ts';
import { defineCommand, type CommandContext } from '../types.ts';
import { runInsert } from './storey-insert.ts';

/** Umí služba kopie druh s tímto klíčem výběru zkopírovat? (Řez se jen posouvá.) */
const copies = (key: SelectionKey | null): boolean => !!key && !!MOVERS.find((mv) => mv.key === key)?.copy;

/**
 * Id všeho, co podlaží patří (registr druhů, `storeyItems` – stejný seznam jako „je podlaží prázdné?“)
 * a co služba kopie umí zkopírovat: stěny s otvory, desky, střechy, trámy, schodiště, zábradlí, místnosti,
 * elektro, kóty, 2D kresba (revize 06-5).
 */
export function storeyContent(m: Model, storeyId: Id): Id[] {
  return storeyItems(m, storeyId)
    .filter((it) => copies(rulesFor(it.kind).selectionKey))
    .map((it) => it.id);
}

/** Vršky „podlaží + N“ kopií stejné jako u originálů před vložením (kopie neprochází novým podlažím). */
function keepTops(m: Model, before: Model, map: ReadonlyMap<Id, Id>): Model {
  const elements = { ...m.elements };
  const rooms = { ...m.rooms };
  const stairs = { ...m.stairs };
  for (const [from, to] of map) {
    const a = before.elements[from];
    const b = elements[to];
    if (a?.category === 'wall' && b?.category === 'wall' && a.height.top.kind === 'storey')
      elements[to] = { ...b, height: { ...b.height, top: a.height.top } };
    const sa = before.stairs[from];
    const sb = stairs[to];
    if (sa && sb && sa.height.top.kind === 'storey')
      stairs[to] = { ...sb, height: { ...sb.height, top: sa.height.top } };
    const ra = before.rooms[from];
    const rb = rooms[to];
    if (ra && rb && ra.top.kind === 'storey') rooms[to] = { ...rb, top: ra.top };
  }
  return { ...m, elements, rooms, stairs };
}

/** Vlastní čísla podle bytů („1A.01“) si v kopii nechají tvar, vymění jen číslo podlaží (zkušební stavby 10-1). */
function keepOwnNumbers(m: Model, before: Model, fromId: Id, storeyId: Id, map: ReadonlyMap<Id, Id>): Model {
  const from = storeyNumber(before, fromId);
  let out = m;
  for (const [a, b] of map) {
    const [src, copy] = [before.rooms[a], out.rooms[b]];
    const number = src && copy && copiedRoomNumber(out, src.number, from, storeyId);
    if (number) out = { ...out, rooms: { ...out.rooms, [b]: { ...copy, number } } };
  }
  return out;
}

/** Kopie místností s automatickým číslem („1.02“) dostanou číslo nového podlaží (fronta K7-3). */
function renumberRooms(m: Model, created: readonly Id[], storeyId: Id): Model {
  const auto = created
    .flatMap((id) => m.rooms[id] ?? [])
    .filter((r) => isAutoRoomNumber(r.number))
    .sort((a, b) => a.number.localeCompare(b.number, 'cs', { numeric: true }));
  const rooms = { ...m.rooms };
  for (const r of auto) rooms[r.id] = { ...r, number: '' };
  for (const r of auto) rooms[r.id] = { ...r, number: nextRoomNumber({ ...m, rooms }, storeyId) };
  return { ...m, rooms };
}

/** Vidí uživatel prvek? Vyloučený z instance skupiny (nebo zásuvka na vyloučené stěně) vidět není. */
function isShown(m: Model, id: Id): boolean {
  const host = m.electroElements[id]?.host;
  return !isExcluded(m, id) && !(host?.kind === 'wall' && isExcluded(m, host.wallId));
}

/** Zkopíruje obsah podlaží `fromId` na podlaží `toId` (na stejné místo). Vrací model a id kopií. */
function copyContent(m: Model, before: Model, fromId: Id, toId: Id, ctx: CommandContext) {
  // Prvek vyloučený z instance skupiny není vidět – kopie (samostatné prvky) by ho ukázala (RD-35).
  const ids = storeyContent(m, fromId).filter((id) => isShown(m, id));
  const sel = selectionByKind(m, ids);
  if (!selectionSize(sel)) return { model: m, created: [] as Id[] };
  const r = copySelection(m, sel, [FAR], ctx);
  const map = r.maps[0] ?? new Map<Id, Id>();
  // Vršek, který na novém podlaží neplatí (deska jiného podlaží, „podlaží + N“ mimo budovu), = stejná výška.
  const spans = spansOf(r.model, r.created);
  const out = fitTops(keepTops(retarget(r.model, new Set(r.created), toId), before, map), spans, r.maps);
  const back = returnFromFar(out, r.created, ctx);
  // Vazba na prvek jiného podlaží (deska na stěnách pod ní) by kopii táhla za originálem (RD-34).
  const own = relinkToStorey(back, r.created, r.maps, toId, true);
  const numbered = keepOwnNumbers(own, before, fromId, toId, map);
  return { model: renumberRooms(numbered, r.created, toId), created: r.created };
}

export const storeyDuplicate = defineCommand<{ storeyId: Id; withElements?: boolean; name?: string }>({
  name: 'storey.duplicate',
  label: 'Duplikovat podlaží',
  description:
    'Vloží nad podlaží storeyId nové podlaží stejné výšky (podlaží nad se posunou) a zkopíruje na něj jeho ' +
    'prvky: stěny s okny a dveřmi, desky, střechy, trámy, schodiště, zábradlí, místnosti, elektro, kóty ' +
    'a 2D kresbu (withElements = false jen prázdné podlaží). Kopie leží na stejném místě v půdorysu a mají stejné výšky vůči podlaží; skupiny se ' +
    'kopírují jako samostatné prvky. Název name, jinak automatický (1.NP…) nebo „<název> – kopie“. Vrací ' +
    '[id podlaží, id okna, …id kopií].',
  group: 'Projekt',
  params: S.object(
    {
      storeyId: S.id,
      withElements: { type: 'boolean', description: 'kopírovat prvky (výchozí ano)' },
      name: { type: 'string' },
    },
    ['storeyId'],
  ),
  run(model, p, ctx) {
    const src = storeyOf(model, p.storeyId);
    const name = p.name ?? (isAutoStoreyName(src.name) ? undefined : `${src.name} – kopie`);
    const ins = runInsert(model, { storeyId: src.id, where: 'above', ...(name ? { name } : {}) }, ctx);
    if (p.withElements === false) return { model: ins.model, created: ins.ids };
    const r = copyContent(ins.model, model, src.id, ins.ids[0], ctx);
    return { model: r.model, created: [...ins.ids, ...r.created] };
  },
});
