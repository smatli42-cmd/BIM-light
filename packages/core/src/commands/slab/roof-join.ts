// Příkazy napojení stropu na šikmou střechu (pokyn uživatele 2026-12-01, vzor Archicad, základ 24): uložený
// vztah strop → střecha + roviny; geometrie (prodloužení, pokos, zúžená skladba střechy nad stropem) se
// počítá z modelu v slab-roof/. Stejný výsledek dává nástroj Spojit prvky (E) i volba v info boxu stropu.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { overlapArea } from '../../junction/slab-wall.ts';
import { roofGeometry } from '../../roof/planes.ts';
import type { Roof } from '../../roof/types.ts';
import type { Slab } from '../../slab/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { SLAB_IDS, slabOf } from './shared.ts';

/** Šikmé roviny střechy, nad kterými strop leží (průnik půdorysů); bez průniku všechny šikmé roviny. */
export function planesOver(model: Model, slab: Slab, roof: Roof): number[] {
  const sloped = roofGeometry(model, roof).planes.filter((p) => p.normal.z < 0.9999);
  const over = sloped.filter((p) => overlapArea([slab.outline], p.polygon) > 1000);
  return (over.length ? over : sloped).map((p) => p.edge);
}

export const slabJoinRoof = defineCommand<{ slabId: Id; roofId: Id; planes?: number[] }>({
  name: 'slab.joinRoof',
  label: 'Napojit strop na střechu',
  description:
    'Napojí strop (podkroví) na šikmou střechu jako uložený vztah (Archicad Spojit / oříznout ke střeše): ' +
    'strop se prodlouží / ořízne ke střeše, vrstvy společné stropu a střeše (odspodu, stejný materiál) přejdou ' +
    'plynule ze stropu do střechy, nad stropem ve střeše pokračují jen zbylé vrstvy (krytina, laťování, ' +
    'pojistná hydroizolace). planes = indexy hran obrysu střechy (rovin); výchozí = šikmé roviny nad stropem. ' +
    'Výsledek ukáže dotaz slab.roofJoins.',
  group: 'Deska',
  params: S.object(
    {
      slabId: S.id,
      roofId: S.id,
      planes: { type: 'array', items: { type: 'integer', minimum: 0 }, description: 'roviny střechy' },
    },
    ['slabId', 'roofId'],
  ),
  run(model, p) {
    const slab = slabOf(model, p.slabId);
    const roof = model.elements[p.roofId];
    if (roof?.category !== 'roof') fail('not-found', `Střecha ${p.roofId} neexistuje`);
    const r = roof as Roof;
    const valid = new Set(roofGeometry(model, r).planes.map((q) => q.edge));
    const planes = p.planes?.length ? [...new Set(p.planes)] : planesOver(model, slab, r);
    const bad = planes.find((i) => !valid.has(i));
    if (bad !== undefined) fail('invalid', `Střecha nemá rovinu ${bad}`);
    if (!planes.length) fail('invalid', 'Střecha nemá šikmou rovinu, ke které by šel strop napojit');
    return { model: putElements(model, [{ ...slab, roofJoin: { roofId: r.id, planes } }]) };
  },
});

export const slabUnjoinRoof = defineCommand<{ slabIds: Id[] }>({
  name: 'slab.unjoinRoof',
  label: 'Zrušit napojení stropu na střechu',
  description: 'Zruší napojení stropů na střechu: strop má zase svůj obrys, střecha celou skladbu.',
  group: 'Deska',
  params: S.object({ slabIds: SLAB_IDS }, ['slabIds']),
  run(model, p) {
    const out = p.slabIds.map((id) => {
      const { roofJoin: _j, ...rest } = slabOf(model, id);
      return rest;
    });
    return { model: putElements(model, out) };
  },
});
