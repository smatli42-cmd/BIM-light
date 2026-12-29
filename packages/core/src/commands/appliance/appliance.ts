// Příkazy spotřebičů (STAV-nabytek-spotrebice S1, S3): údaje typu (zkratka, nika, čelo, výrobce, kód,
// přípojky), knihovna obecných typů 60 cm a digestoř nad varnou deskou. Vložení kusu je item.place.
import { againstWall, wallNear } from '../../cabinet/place.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { builtinOf } from '../../item/template-for.ts';
import {
  APPLIANCE_CONNECTIONS,
  APPLIANCE_FRONTS,
  type ApplianceConnection,
  type ApplianceFront,
  type ApplianceNiche,
  type ApplianceSpec,
} from '../../appliance/types.ts';
import { WALL_FIXTURES } from '../../fixture/kind.ts';
import { HOOD_CLEARANCE } from '../../item/place-default.ts';
import type { Id } from '../../ids/index.ts';
import { itemShape } from '../../item/frame.ts';
import { TEMPLATES } from '../../item/templates/index.ts';
import type { Item, ItemTemplateId } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { itemOf, itemTypeOf, putItemType } from '../item/shared.ts';
import { itemPlace } from '../item/place.ts';
import { newItemType } from '../item/types.ts';

const GROUP = 'Nábytek';

const RANGE: JsonSchema = S.object(
  { min: S.number('nejmenší (mm)', { minimum: 0 }), max: S.number('největší (mm)', { minimum: 0 }) },
  ['min', 'max'],
);
const NICHE: JsonSchema = S.object(
  { width: RANGE, height: RANGE, depth: S.number('nejmenší hloubka niky (mm)', { minimum: 0 }) },
  ['width', 'height', 'depth'],
);

function checkedNiche(n: ApplianceNiche): ApplianceNiche {
  for (const [k, r] of [
    ['šířka', n.width],
    ['výška', n.height],
  ] as const)
    if (r.min > r.max)
      fail('invalid-params', `niche: ${k} niky – nejmenší ${r.min} je větší než největší ${r.max}`);
  return n;
}

export const applianceSetType = defineCommand<{
  typeId: Id;
  label?: string;
  niche?: ApplianceNiche | null;
  front?: ApplianceFront;
  maker?: string;
  code?: string;
  connections?: ApplianceConnection[];
}>({
  name: 'appliance.setType',
  label: 'Údaje spotřebiče',
  description:
    'Údaje typu spotřebiče: label = zkratka v půdorysu (T, MV…; prázdná = bez textu), niche = vestavná nika ' +
    '{ width: {min, max}, height: {min, max}, depth } v mm (null = bez niky), front = čelo own / integrated ' +
    '(integrované čelo nábytku – myčka, lednice), maker = výrobce, code = kód výrobku, connections = přípojky ' +
    '(230V, 400V, water, drain – jen údaj pro Elektro a ZTI). Ostatní údaje zůstanou.',
  group: GROUP,
  examples: [{ typeId: 'TYPE_ID', maker: 'Výrobce', code: 'BO-600' }],
  params: S.object(
    {
      typeId: S.id,
      label: { type: 'string', description: 'zkratka v půdorysu' },
      niche: { oneOf: [NICHE, { type: 'null' }] },
      front: S.enumOf(APPLIANCE_FRONTS, 'čelo: own vlastní / integrated čelo nábytku'),
      maker: { type: 'string', description: 'výrobce' },
      code: { type: 'string', description: 'kód výrobku' },
      connections: { type: 'array', items: S.enumOf(APPLIANCE_CONNECTIONS, 'přípojka') },
    },
    ['typeId'],
  ),
  run(model, { typeId, niche, ...p }) {
    const t = itemTypeOf(model, typeId);
    if (t.function !== 'appliance' || !t.appliance) fail('invalid-params', `Typ ${t.mark} není spotřebič`);
    const base: ApplianceSpec = t.appliance;
    const { niche: _n, ...rest } = base;
    const next: ApplianceSpec = {
      ...(niche === null ? rest : base),
      ...(niche && { niche: checkedNiche(niche) }),
      ...(p.label !== undefined && { label: p.label.trim() }),
      ...(p.front && { front: p.front }),
      ...(p.maker !== undefined && { maker: p.maker.trim() }),
      ...(p.code !== undefined && { code: p.code.trim() }),
      ...(p.connections && { connections: [...new Set(p.connections)] }),
    };
    return { model: putItemType(model, { ...t, appliance: next }) };
  },
});

/** Šablony kuchyňských spotřebičů v pořadí knihovny; pračka a sušička stojí u stěny jako zařizovací předměty. */
export const APPLIANCE_TEMPLATES = (Object.keys(TEMPLATES) as ItemTemplateId[]).filter(
  (k) => TEMPLATES[k].function === 'appliance' && !(WALL_FIXTURES as readonly string[]).includes(k),
);

export const applianceLibrary = defineCommand<Record<string, never>>({
  name: 'appliance.library',
  label: 'Knihovna spotřebičů',
  description:
    'Založí obecné typy spotřebičů 60 cm (trouba, mikrovlnka, kompakt, myčka, lednice, kávovar, zásuvka na ' +
    'ohřev, varná deska, digestoř) bez výrobce; šablona, která už typ v projektu má, se přeskočí. Vrací id ' +
    'nových typů.',
  group: GROUP,
  params: S.object({}, []),
  run(model, _p, ctx) {
    let m = model;
    const created: Id[] = [];
    for (const k of APPLIANCE_TEMPLATES) {
      if (Object.values(m.itemTypes).some((t) => builtinOf(t.source) === k)) continue;
      const r = newItemType(m, ctx, k, {});
      m = r.model;
      created.push(r.type.id);
    }
    return { model: m, created };
  },
});

export { HOOD_CLEARANCE };

/** Nejdál od středu varné desky ke stěně, na kterou komín digestoře patří; dál je deska na ostrůvku (mm). */
const HOOD_WALL = 500;

/**
 * Zadní hrana digestoře na líci stěny za varnou deskou se středem `mid` (`back` = bod za ním, ať v rohu nevyhraje
 * boční stěna); null = za deskou stěna není (ostrůvek).
 */
function hoodOnWall(m: Model, hob: Item, mid: Vec2, back: Vec2, bottom: number): Vec2 | null {
  const w = wallNear(m, hob.storeyId, back, 2 * HOOD_WALL, bottom);
  const at = w && againstWall(m, w, back, 0, 0);
  if (!at || Math.hypot(at.position.x - mid.x, at.position.y - mid.y) > HOOD_WALL) return null;
  const turn = (((at.angle - hob.rotation) % 360) + 360) % 360;
  return Math.min(turn, 360 - turn) < 0.5 ? at.position : null;
}

export const appliancePlaceHood = defineCommand<{ hobId: Id; typeId?: Id; clearance?: number }>({
  name: 'appliance.placeHood',
  label: 'Digestoř nad varnou deskou',
  description:
    'Vloží digestoř (typ typeId, jinak typ šablony hood) nad varnou desku hobId: osa na osu desky, stejné ' +
    'natočení, zády ke stěně za deskou (na ostrůvku střed nad středem desky), spodek clearance mm nad horní plochou varné desky (výchozí 650). Jen pomůcka pro AI: digestoř ' +
    'se umístí jednou a dál stojí sama (s deskou není svázaná); ručně se vkládá nástrojem Předmět. Vrací id.',
  group: GROUP,
  params: S.object(
    {
      hobId: S.id,
      typeId: S.id,
      clearance: S.number('odstup spodku nad varnou deskou (mm)', { minimum: 300, maximum: 1500 }),
    },
    ['hobId'],
  ),
  run(model, p, ctx) {
    const hob = itemOf(model, p.hobId);
    if (builtinOf(itemTypeOf(model, hob.typeId).source) !== 'hob')
      fail('invalid-params', 'hobId: předmět není varná deska');
    if (p.typeId && builtinOf(itemTypeOf(model, p.typeId).source) !== 'hood')
      fail('invalid-params', 'typeId: typ není digestoř');
    const s = itemShape(model, hob);
    const hood =
      (p.typeId && model.itemTypes[p.typeId]) ||
      Object.values(model.itemTypes).find((t) => builtinOf(t.source) === 'hood');
    const hd = Number(hood?.params['depth'] ?? TEMPLATES.hood.params.find((x) => x.key === 'depth')?.default);
    const a = (hob.rotation * Math.PI) / 180;
    const behind = (by: number) => ({ x: hob.point.x - Math.sin(a) * by, y: hob.point.y + Math.cos(a) * by });
    const mid = (s?.depth ?? 0) / 2;
    const elevation = hob.elevation + (s?.height ?? 0) + (p.clearance ?? HOOD_CLEARANCE);
    // Komín stojí u stěny (zkušební stavby 5-11); na ostrůvku je střed digestoře nad středem desky.
    const point = hoodOnWall(model, hob, behind(-mid), behind(0), elevation) ?? behind(hd / 2 - mid);
    return itemPlace.run(
      model,
      {
        ...(hood ? { typeId: hood.id } : { template: 'hood' }),
        storeyId: hob.storeyId,
        point,
        rotation: hob.rotation,
        elevation,
      },
      ctx,
    );
  },
});
