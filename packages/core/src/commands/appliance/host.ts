// Vložení spotřebiče do přihrádky skříně (STAV-nabytek-spotrebice S2): kontrola hostitele, poloha z přihrádky
// a obsah přihrádky – bez polic, čelo žádné nebo integrované (podle čela typu). Volá item.place a item.update.
import { pickSpace } from '../../appliance/fit.ts';
import { hostedPose, hostPath, spaceLabel } from '../../appliance/host.ts';
import type { ApplianceHost } from '../../appliance/types.ts';
import { laidSpaces, spacesOf } from '../../cabinet/spaces.ts';
import type { CabinetSpace, SpaceFront } from '../../cabinet/types.ts';
import { replaceAt } from '../../panel-grid/edit.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { slotOf } from '../../item/mount-types.ts';
import type { Item, ItemType } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { cabinetSetSpace } from '../cabinet/spaces.ts';
import { cabinetOf } from '../cabinet/shared.ts';
import type { JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';

export const HOST_PATH_SCHEMA: JsonSchema = {
  type: 'array',
  items: { type: 'integer', minimum: 0 },
  description:
    'cesta k přihrádce (cabinet.spaces ukáže cesty; [] = celá skříň); chybí = vybere se sama nejnižší ' +
    'volná přihrádka, do které se spotřebič vejde (jinak nejbližší volná k bodu point)',
};

/** Hostitel z parametrů příkazu: cesta chybí = přihrádka se vybere sama (klik do skříňky). */
export interface HostParam {
  readonly cabinetId: Id;
  readonly path?: readonly number[];
}

/**
 * Hostitel pro kus typu `t`: zadaná přihrádka, nebo vybraná (pickSpace). Skříň bez volné přihrádky = null
 * a hláška do `notes` (kus se postaví volně v bodě `at`); bez bodu příkaz odmítne.
 */
export function resolveHost(
  m: Model,
  t: ItemType,
  h: HostParam,
  at: Vec2 | undefined,
  notes: string[],
  except?: Id,
): ApplianceHost | null {
  if (h.path) return checkedHost(m, { cabinetId: h.cabinetId, path: h.path });
  const c = cabinetOf(m, h.cabinetId);
  if (t.function !== 'appliance' || !t.appliance?.niche)
    fail('invalid-params', `mount: ${t.name} se do přihrádky nevkládá (nemá vestavnou niku)`);
  const pick = pickSpace(m, t, c.id, at, except);
  if (pick) return checkedHost(m, { cabinetId: c.id, path: pick.path });
  if (!at) fail('invalid', `Skříň ${c.mark} nemá volnou přihrádku`);
  notes.push(`Skříň ${c.mark} nemá volnou přihrádku – spotřebič ${t.mark} stojí volně.`);
  return null;
}

/** Zkontrolovaný hostitel: skříň s korpusem a přihrádka (ne dělení). */
export function checkedHost(m: Model, host: ApplianceHost): ApplianceHost {
  const c = cabinetOf(m, host.cabinetId);
  if (!c.corpus)
    fail('invalid', 'Skříň nemá korpus – spotřebič jde jen do přihrádky skříně z pomůcky korpus');
  const ok = laidSpaces(c).spaces.some(
    (s) => s.path.length === host.path.length && s.path.every((v, i) => v === host.path[i]),
  );
  if (!ok) fail('invalid-params', `mount.path: skříň ${c.mark} nemá přihrádku ${JSON.stringify(host.path)}`);
  return { cabinetId: host.cabinetId, path: [...host.path] };
}

/** Přihrádka už obsazená jiným spotřebičem se odmítne (jedna přihrádka = jeden spotřebič). */
function checkFree(m: Model, it: Item, h: ApplianceHost): void {
  const same = (o: Item) =>
    o.id !== it.id &&
    slotOf(o)?.cabinetId === h.cabinetId &&
    hostPath(m, slotOf(o) as ApplianceHost)?.join() === h.path.join();
  const other = Object.values(m.items).find(same);
  if (!other) return;
  const mark = m.itemTypes[other.typeId]?.mark ?? '';
  const cab = m.cabinets[h.cabinetId]?.mark ?? '';
  fail('invalid', `mount: v přihrádce ${spaceLabel(h.path)} skříně ${cab} už je spotřebič ${mark}`);
}

/**
 * Stálé id přihrádky na `path` (SP-1): stávající, je-li ve skříni jediné, jinak nové „p<n>“.
 * Vrátí model se skříní, kde přihrádka id nese, a host s id.
 */
function withSpaceId(m: Model, h: ApplianceHost): { model: Model; host: ApplianceHost } {
  const c = m.cabinets[h.cabinetId];
  if (!c) return { model: m, host: h };
  const ids = laidSpaces(c).spaces.map((s) => s.panel.id);
  const at = laidSpaces(c).spaces.find((s) => s.path.join() === h.path.join())?.panel;
  const own = at?.id;
  if (own !== undefined && ids.filter((x) => x === own).length === 1)
    return { model: m, host: { ...h, space: own } };
  let n = 1;
  while (ids.includes(`p${n}`)) n++;
  const id = `p${n}`;
  const spaces = replaceAt(spacesOf(c), h.path, (x) => ({ ...(x as CabinetSpace), id }));
  const model = { ...m, cabinets: { ...m.cabinets, [c.id]: { ...c, spaces } } };
  return { model, host: { ...h, space: id } };
}

/** Výška integrovaného spotřebiče (mm), od které má čelo panty (lednice). */
const TALL = 1000;

/** Kus v přihrádce: přihrádka bez polic s čelem podle typu, kus na místě přihrádky. */
export function putInHost(m: Model, it: Item, host: ApplianceHost, ctx: CommandContext): Model {
  const t = m.itemTypes[it.typeId];
  if (t?.function !== 'appliance') fail('invalid-params', 'mount: do přihrádky skříně jde jen spotřebič');
  if (!t.appliance?.niche)
    fail('invalid-params', `mount: ${t.name} se do přihrádky nevkládá (nemá vestavnou niku)`);
  const h = checkedHost(m, host);
  checkFree(m, it, h);
  const front: SpaceFront = t.appliance.front === 'integrated' ? 'integrated' : 'none';
  // Vysoký integrovaný spotřebič (lednice) má čelo na pantech (vlevo), nízký (myčka) sklopné.
  const tall = front === 'integrated' && Number(it.params['height'] ?? 0) > TALL;
  const patch = {
    cabinetId: h.cabinetId,
    path: h.path,
    shelves: 0,
    front,
    // Posuvné dveře zůstanou; když do nich spotřebič zasahuje, řekne to upozornění (appliance/sliding-clash.ts).
    keepSliding: true,
    ...(tall && { hinge: 'left' as const }),
  };
  const { model: spaced, host: held } = withSpaceId(cabinetSetSpace.run(m, patch, ctx).model, h);
  const placed: Item = { ...it, mount: { kind: 'slot', ...held } };
  const pose = hostedPose(spaced, placed, held);
  return { ...spaced, items: { ...spaced.items, [it.id]: { ...placed, ...pose } } };
}
