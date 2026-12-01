// Příkaz Duplikovat podlaží (správa podlaží, vzor Revit Duplicate / Archicad Kopírovat podlaží): nové podlaží
// stejné výšky se vloží nad vybrané a zkopírují se na něj prvky vybraného podlaží – stejné místo v půdorysu,
// výšky vůči podlaží stejné (služba přesunu a kopie K1 + převázání jako u kopie skupiny na podlaží).
// Kopie se dělá daleko mimo výkres a pak vrátí na místo, aby se nenapojila na originál.
import { retarget } from '../../group/storeys.ts';
import type { Id } from '../../ids/index.ts';
import { isAutoStoreyName } from '../../model/storey-names.ts';
import type { Model } from '../../model/types.ts';
import { selectionOf } from '../../group/copy.ts';
import { copySelection, moveSelection, selectionSize } from '../../transform/registry.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, type CommandContext } from '../types.ts';
import { runInsert } from './storey-insert.ts';

const FAR = { x: 1e7, y: 0, z: 0 };
const BACK = { x: -FAR.x, y: 0, z: 0 };

/** Id všech prvků podlaží, které umí služba kopie (stěny s otvory, desky, střechy, trámy, místnosti…). */
export function storeyContent(m: Model, storeyId: Id): Id[] {
  const on = <T extends { id: Id; storeyId: Id }>(rec: Readonly<Record<Id, T>>) =>
    Object.values(rec)
      .filter((x) => x.storeyId === storeyId)
      .map((x) => x.id);
  return [
    ...on(m.elements),
    ...on(m.openings),
    ...on(m.rooms),
    ...on(m.electroElements),
    ...on(m.dimensions),
    ...on(m.slabOpenings),
    ...on(m.planLevelDims),
    ...Object.values(m.drafts)
      .filter((d) => d.owner.kind === 'storey' && d.owner.storeyId === storeyId)
      .map((d) => d.id),
  ];
}

/** Vršky „podlaží + N“ kopií stejné jako u originálů před vložením (kopie neprochází novým podlažím). */
function keepTops(m: Model, before: Model, map: ReadonlyMap<Id, Id>): Model {
  const elements = { ...m.elements };
  const rooms = { ...m.rooms };
  for (const [from, to] of map) {
    const a = before.elements[from];
    const b = elements[to];
    if (a?.category === 'wall' && b?.category === 'wall' && a.height.top.kind === 'storey')
      elements[to] = { ...b, height: { ...b.height, top: a.height.top } };
    const ra = before.rooms[from];
    const rb = rooms[to];
    if (ra && rb && ra.top.kind === 'storey') rooms[to] = { ...rb, top: ra.top };
  }
  return { ...m, elements, rooms };
}

/** Zkopíruje obsah podlaží `fromId` na podlaží `toId` (na stejné místo). Vrací model a id kopií. */
function copyContent(m: Model, before: Model, fromId: Id, toId: Id, ctx: CommandContext) {
  const sel = selectionOf(m, storeyContent(m, fromId));
  if (!selectionSize(sel)) return { model: m, created: [] as Id[] };
  const r = copySelection(m, sel, [FAR], ctx);
  const map = r.maps[0] ?? new Map<Id, Id>();
  let out = retarget(r.model, new Set(r.created), map, toId);
  out = keepTops(out, before, map);
  const back = selectionOf(
    out,
    r.created.filter((id) => !out.openings[id]),
  );
  if (selectionSize(back)) out = moveSelection(out, back, BACK, ctx);
  return { model: out, created: r.created };
}

export const storeyDuplicate = defineCommand<{ storeyId: Id; withElements?: boolean; name?: string }>({
  name: 'storey.duplicate',
  label: 'Duplikovat podlaží',
  description:
    'Vloží nad podlaží storeyId nové podlaží stejné výšky (podlaží nad se posunou) a zkopíruje na něj jeho ' +
    'prvky: stěny s okny a dveřmi, desky, střechy, trámy, místnosti, elektro, kóty (withElements = false jen ' +
    'prázdné podlaží). Kopie leží na stejném místě v půdorysu a mají stejné výšky vůči podlaží; skupiny se ' +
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
