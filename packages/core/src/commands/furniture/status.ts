// Stav (fáze) nábytku a zařizovacích předmětů – stávající, bourání, nový. Co ke kusu patří (dřez v desce, spotřebič
// ve skříni, deska nad skříňkami), jde s ním, pokud mělo stejný stav; jinak by po vybourané lince zůstal nový dřez.
import { assemblyPickIds } from '../../furniture-assembly/members.ts';
import type { Id } from '../../ids/index.ts';
import { isHostedBy } from '../../item/host-id.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const pieceOf = (m: Model, id: Id) => m.cabinets[id] ?? m.items[id] ?? m.worktops[id];

/** Id sestavy = všechny její kusy a společné díly. */
function piecesOf(m: Model, id: Id): readonly Id[] {
  const a = m.furnitureAssemblies[id];
  if (a) return assemblyPickIds(m, a);
  return pieceOf(m, id) ? [id] : fail('not-found', `Kus nábytku ani předmět ${id} neexistuje`);
}

/** Vybrané kusy a s nimi desky nad nimi a předměty v nich, které měly stejný stav. */
function withParts(m: Model, picked: ReadonlySet<Id>): ReadonlySet<Id> {
  const was = new Set([...picked].map((id) => pieceOf(m, id)?.status));
  const decks = Object.values(m.worktops)
    .filter((w) => was.has(w.status) && w.cabinetIds.every((id) => picked.has(id)))
    .map((w) => w.id);
  const hosts = new Set([...picked, ...decks]);
  const items = Object.values(m.items)
    .filter((it) => was.has(it.status) && isHostedBy(it, hosts))
    .map((it) => it.id);
  return new Set([...hosts, ...items]);
}

function putStatus<T extends { readonly id: Id; readonly status: Status }>(
  all: Readonly<Record<Id, T>>,
  ids: ReadonlySet<Id>,
  status: Status,
): Readonly<Record<Id, T>> {
  const next = Object.values(all).filter((x) => ids.has(x.id) && x.status !== status);
  return next.length ? { ...all, ...Object.fromEntries(next.map((x) => [x.id, { ...x, status }])) } : all;
}

/** Sestava má stav svých kusů (dostávají ho i její nové společné díly); smíšená si nechá dosavadní. */
function assembliesOf(m: Model, status: Status): Model['furnitureAssemblies'] {
  const whole = Object.values(m.furnitureAssemblies)
    .filter((a) => a.memberIds.length && a.memberIds.every((id) => m.cabinets[id]?.status === status))
    .map((a) => a.id);
  return putStatus(m.furnitureAssemblies, new Set(whole), status);
}

export const furnitureSetStatus = defineCommand<{ elementIds: Id[]; status: Status }>({
  name: 'furniture.setStatus',
  label: 'Stav nábytku a předmětů',
  description:
    'Stav (fáze) kusů elementIds: existing = stávající, demolished = bourání, new = nový. Skříně, stoly, předměty ' +
    '(i zařizovací a spotřebiče), pracovní desky; id sestavy = všechny její kusy. Deska nad vybranými skříňkami a ' +
    'předměty v nich (dřez, trouba) jdou s nimi, pokud měly stejný stav. Stěny, místnosti a elektro mají stav ve ' +
    'svých příkazech.',
  group: 'Nábytek',
  examples: [{ elementIds: ['ITEM_ID'], status: 'demolished' }],
  params: S.object(
    {
      elementIds: { type: 'array', items: S.id, minItems: 1, description: 'kusy nebo sestavy' },
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new'),
    },
    ['elementIds', 'status'],
  ),
  run(model, { elementIds, status }) {
    const ids = withParts(model, new Set(elementIds.flatMap((id) => piecesOf(model, id))));
    const m = {
      ...model,
      cabinets: putStatus(model.cabinets, ids, status),
      items: putStatus(model.items, ids, status),
      worktops: putStatus(model.worktops, ids, status),
    };
    return { model: { ...m, furnitureAssemblies: assembliesOf(m, status) } };
  },
});
