// Vložení spotřebiče do přihrádky skříně (STAV-nabytek-spotrebice S2): kontrola hostitele, poloha z přihrádky
// a obsah přihrádky – bez polic, čelo žádné nebo integrované (podle čela typu). Volá item.place a item.update.
import { hostedPose, spaceLabel } from '../../appliance/host.ts';
import type { ApplianceHost } from '../../appliance/types.ts';
import { laidSpaces } from '../../cabinet/spaces.ts';
import type { SpaceFront } from '../../cabinet/types.ts';
import type { Item } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { cabinetSetSpace } from '../cabinet/spaces.ts';
import { cabinetOf } from '../cabinet/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';

export const HOST_SCHEMA: JsonSchema = S.object(
  {
    cabinetId: S.id,
    path: {
      type: 'array',
      items: { type: 'integer', minimum: 0 },
      description: 'cesta k přihrádce (cabinet.spaces ukáže cesty; [] = celá skříň)',
    },
  },
  ['cabinetId', 'path'],
);

/** Zkontrolovaný hostitel: skříň s korpusem a přihrádka (ne dělení). */
export function checkedHost(m: Model, host: ApplianceHost): ApplianceHost {
  const c = cabinetOf(m, host.cabinetId);
  if (!c.corpus)
    fail('invalid', 'Skříň nemá korpus – spotřebič jde jen do přihrádky skříně z pomůcky korpus');
  const ok = laidSpaces(c).spaces.some(
    (s) => s.path.length === host.path.length && s.path.every((v, i) => v === host.path[i]),
  );
  if (!ok) fail('invalid-params', `host.path: skříň ${c.mark} nemá přihrádku ${JSON.stringify(host.path)}`);
  return { cabinetId: host.cabinetId, path: [...host.path] };
}

/** Přihrádka už obsazená jiným spotřebičem se odmítne (jedna přihrádka = jeden spotřebič). */
function checkFree(m: Model, it: Item, h: ApplianceHost): void {
  const same = (o: Item) =>
    o.id !== it.id && o.host?.cabinetId === h.cabinetId && o.host.path.join() === h.path.join();
  const other = Object.values(m.items).find(same);
  if (!other) return;
  const mark = m.itemTypes[other.typeId]?.mark ?? '';
  const cab = m.cabinets[h.cabinetId]?.mark ?? '';
  fail('invalid', `host: v přihrádce ${spaceLabel(h.path)} skříně ${cab} už je spotřebič ${mark}`);
}

/** Výška integrovaného spotřebiče (mm), od které má čelo panty (lednice). */
const TALL = 1000;

/** Kus v přihrádce: přihrádka bez polic s čelem podle typu, kus na místě přihrádky. */
export function putInHost(m: Model, it: Item, host: ApplianceHost, ctx: CommandContext): Model {
  const t = m.itemTypes[it.typeId];
  if (t?.kind !== 'appliance') fail('invalid-params', 'host: do přihrádky skříně jde jen spotřebič');
  if (!t.appliance?.niche)
    fail('invalid-params', `host: ${t.name} se do přihrádky nevkládá (nemá vestavnou niku)`);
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
    ...(tall && { hinge: 'left' as const }),
  };
  const spaced = cabinetSetSpace.run(m, patch, ctx).model;
  const placed: Item = { ...it, host: h };
  const pose = hostedPose(spaced, placed, h);
  return { ...spaced, items: { ...spaced.items, [it.id]: { ...placed, ...pose } } };
}
