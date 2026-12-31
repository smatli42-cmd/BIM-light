// Příkazy: Seskupit (Ctrl+G) a Zrušit skupinu (Ctrl+Shift+G) – pravidla-interakce: Skupiny prvků 2.
import { maxOf, minOf } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { anchors } from '../../group/follow.ts';
import { outsideDims } from '../../group/dims.ts';
import { expandMember, isMemberId, leafMembers, topGroupOf } from '../../group/members.ts';
import { pieceAssembly } from '../../furniture-assembly/members.ts';
import { ownedByStairs, railingHosts } from '../../group/stairs.ts';
import { withWorktops } from '../../group/worktops.ts';
import { ORIGIN_PLACEMENT, type Group } from '../../group/types.ts';
import { wholeKind } from '../../furniture-assembly/whole-kind.ts';
import { itemOf } from '../../rules/items.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { assertFreeName, cleanName, defaultGroupName, groupRec, IDS, putGroups } from './shared.ts';

/** Co za prvek do skupiny jde: nejvyšší skupina nad ním, jinak sestava, jejímž je kusem (S2), jinak on sám. */
function pickOf(m: Model, id: Id): Id {
  if (m.groups[id]) return topGroupOf(m, id) ?? id;
  const unit = m.furnitureAssemblies[id] ? id : (pieceAssembly(m, id)?.id ?? id);
  return topGroupOf(m, unit) ?? unit;
}

/**
 * Prvek ve skupině se do nové skupiny vezme celou skupinou (vnořená); kus sestavy celou sestavou (S2); otvor
 * patří své stěně; kóta vedoucí i na prvek mimo skupinu se nevezme (skupiny-rozbor chyba 3).
 */
function normalize(m: Model, input: readonly Id[]): Id[] {
  // Zábradlí na vybraných schodištích a otvor ve stropě, který schodiště vyřízlo, patří schodišti (revize 08-1).
  const owned = ownedByStairs(m, new Set(input.filter((id) => m.stairs[id])));
  const ids = withWorktops(m, input).filter((id) => !owned.has(id));
  const out: Id[] = [];
  for (const id of ids) {
    if (!isMemberId(m, id)) {
      if (itemOf(m, id)) fail('invalid', `Prvek ${id} do skupiny nejde – tento druh nemůže být jejím členem`);
      fail('not-found', `Prvek ${id} neexistuje`);
    }
    const pick = pickOf(m, id);
    if (!out.includes(pick)) out.push(pick);
  }
  assertRailingHosts(m, out);
  const hosts = new Set(out);
  const inner = out.filter((id) => !(m.openings[id] && hosts.has(m.openings[id]?.hostId ?? '')));
  const outside = new Set(outsideDims(m, inner));
  return inner.filter((id) => !outside.has(id));
}

/** Zábradlí na schodišti nebo hraně desky jde do skupiny jen s nimi – v kopii by nemělo na čem stát (návrhy A20). */
export function assertRailingHosts(m: Model, ids: readonly Id[]) {
  const inside = new Set(ids.flatMap((id) => (m.groups[id] ? leafMembers(m, id) : [id])));
  for (const id of ids) {
    const host = railingHosts(m, id).find((h) => !inside.has(h));
    if (!host) continue;
    const what = m.stairs[host] ? 'se schodištěm, na kterém je' : 's deskou, po jejíž hraně vede';
    fail('invalid', `Zábradlí jde do skupiny jen ${what}`);
  }
}

function storeyOf(m: Model, ids: readonly Id[]): Id {
  for (const id of ids) {
    const rec = (m.elements[id] ??
      m.groups[id] ??
      m.stairs[id] ??
      m.railings[id] ??
      m.rooms[id] ??
      m.dimensions[id] ??
      m.furnitureAssemblies[id] ??
      m.openings[id]) as { storeyId?: Id } | undefined;
    if (rec?.storeyId) return rec.storeyId;
  }
  return Object.keys(m.storeys)[0] ?? fail('invalid', 'Projekt nemá podlaží');
}

/** Počátek skupiny = střed obálky prvků (jako Revit); otáčení ve fázi B jde kolem něj. */
function center(m: Model, ids: readonly Id[]) {
  const pts = ids
    .flatMap((id) => (m.groups[id] ? leafMembers(m, id) : expandMember(m, id)))
    .flatMap((id) => anchors(m, id));
  if (!pts.length) return ORIGIN_PLACEMENT;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const r = (v: number) => Math.round(v);
  return {
    ...ORIGIN_PLACEMENT,
    x: r((minOf(xs) + maxOf(xs)) / 2),
    y: r((minOf(ys) + maxOf(ys)) / 2),
  };
}

/** Seskupit nad samotným nábytkem dělá sestavu (navrh-skupina-sestava 3.7): chyba s opravou pro AI. */
function refuseFurniture(m: Model, ids: readonly Id[]) {
  const k = wholeKind(m, ids);
  if (k.kind === 'assembly')
    fail(
      'invalid',
      `Výběr je jen nábytek – seskup ho sestavou: assembly.create {"memberIds": ${JSON.stringify(k.memberIds)}}`,
    );
}

export const groupCreate = defineCommand<{ memberIds: Id[]; name?: string }>({
  name: 'group.create',
  label: 'Seskupit',
  description:
    'Seskupí prvky (stěny, desky, střechy, trámy, schodiště, zábradlí, otvory, kóty, místnosti i jiné skupiny) do nové ' +
    'skupiny s názvem (např. „Plná vazba V1“). Vznikne typ skupiny a jeho první instance. Zábradlí na ' +
    'schodišti a otvor ve stropě, který schodiště vyřízlo, jdou se schodištěm samy; zábradlí po hraně desky jen s tou deskou; pracovní deska jde se ' +
    'svými skříňkami (vybraná deska přibere skříňky, všechny skříňky pod deskou přiberou desku). Prvek, který už je ve ' +
    'skupině, se vezme celou skupinou (vnořená skupina); kus sestavy nábytku celou sestavou (id sestavy jde ' +
    'i přímo, sestava je pak členem skupiny). Kóta, která vede i na prvek mimo skupinu, se do ' +
    'skupiny nevezme. Prvky si nechají stav, typ i zámek generátoru. ' +
    'Výběr jen z nábytku odmítne s návodem na assembly.create (nábytek se seskupuje sestavou). ' +
    'Vrací [id skupiny, id typu].',
  group: 'Skupiny',
  shortcut: 'Ctrl+G',
  params: S.object(
    {
      memberIds: IDS,
      name: { type: 'string', description: 'název skupiny' },
    },
    ['memberIds'],
  ),
  run(model, p, ctx) {
    refuseFurniture(model, p.memberIds);
    const memberIds = normalize(model, p.memberIds);
    if (!memberIds.length) fail('invalid', 'Nic není vybráno');
    if (memberIds.length === 1 && model.groups[memberIds[0] as Id])
      fail('invalid', 'Výběr už je jedna skupina');
    const type = {
      id: ctx.newId(),
      name: assertFreeName(model, cleanName(p.name) ?? defaultGroupName(model)),
    };
    const g: Group = {
      id: ctx.newId(),
      typeId: type.id,
      storeyId: storeyOf(model, memberIds),
      placement: center(model, memberIds),
      memberIds,
    };
    return { model: putGroups(model, [g], [type]), created: [g.id, type.id] };
  },
});

export const groupUngroup = defineCommand<{ groupIds: Id[] }>({
  name: 'group.ungroup',
  label: 'Zrušit skupinu',
  description:
    'Zruší skupiny (prvky zůstanou). Vnořené skupiny zůstanou samostatně; skupina vnořená v jiné se v ní ' +
    'nahradí svými členy.',
  group: 'Skupiny',
  shortcut: 'Ctrl+Shift+G',
  params: S.object({ groupIds: IDS }, ['groupIds']),
  run(model, p) {
    p.groupIds.forEach((id) => groupRec(model, id));
    let groups = { ...model.groups };
    for (const id of p.groupIds) {
      const g = groups[id];
      if (!g) continue;
      groups = Object.fromEntries(
        Object.values(groups)
          .filter((x) => x.id !== id)
          .map((x) => [
            x.id,
            x.memberIds.includes(id)
              ? { ...x, memberIds: x.memberIds.flatMap((m) => (m === id ? g.memberIds : [m])) }
              : x,
          ]),
      );
    }
    return { model: { ...model, groups } };
  },
});
