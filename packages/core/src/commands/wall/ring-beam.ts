// Příkaz: věnec na zdi (docs/navrh-podkrovi-detaily.md 5). Ukládá se jen výška a zvolený materiál; poloha, délka a objem
// se počítají (ring-beam/level.ts).
import type { Id } from '../../ids/index.ts';
import { putElements } from '../../model/update.ts';
import { DEFAULT_RING_HEIGHT, ringConcrete } from '../../ring-beam/level.ts';
import type { Wall, WallRingBeam } from '../../wall/types.ts';
import { wallSection } from '../../wall/queries.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { WALL_IDS } from './shared.ts';

interface RingBeamParams {
  readonly wallIds: Id[];
  readonly on?: boolean;
  readonly height?: number;
  readonly materialId?: Id | null;
}

function changed(w: Wall, p: RingBeamParams): Wall {
  const { ringBeam: old, ...rest } = w;
  if (p.on === false) return rest;
  const materialId = p.materialId === undefined ? old?.materialId : p.materialId;
  const ringBeam: WallRingBeam = {
    height: p.height ?? old?.height ?? DEFAULT_RING_HEIGHT,
    ...(materialId ? { materialId } : {}),
  };
  return { ...rest, ringBeam };
}

export const wallSetRingBeam = defineCommand<RingBeamParams>({
  name: 'wall.setRingBeam',
  label: 'Věnec na zdi',
  description:
    'Železobetonový věnec v šířce nosné vrstvy, který drží na vršku zdi: u zdi pod pozednicí končí jejím spodkem, u štítu ' +
    'je ve výšce věnce okapové zdi. Při změně výšky zdi se posune s ní. on false = zrušit; height = výška v mm ' +
    `(výchozí ${DEFAULT_RING_HEIGHT}); materialId = jiný materiál, null = železobeton. Vynechaná volba zůstane. ` +
    'Výkaz: zdroj ring-beams (délka, objem). U betonového stropu bývá věnec součástí desky, tam ho nezapínej.',
  group: 'Stěna',
  params: S.object(
    {
      wallIds: WALL_IDS,
      on: { type: 'boolean', description: 'true = zapnout (výchozí), false = zrušit' },
      height: S.number('výška věnce (mm)', { minimum: 50, maximum: 2000 }),
      materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál; null = železobeton' },
    },
    ['wallIds'],
  ),
  run(model, p) {
    if (p.materialId && !model.materials[p.materialId])
      fail('not-found', `Materiál ${p.materialId} neexistuje`);
    const walls = p.wallIds.map((id) => wallOf(model, id));
    const bare = walls.find((w) => !wallSection(model, w).layers.some((l) => l.layer.function === 'core'));
    if (bare && p.on !== false) fail('invalid', `Zeď ${bare.id} nemá nosnou vrstvu, věnec nemá kde být`);
    const next = walls.map((w) => changed(w, p));
    if (next.some((w) => w.ringBeam && !w.ringBeam.materialId) && !ringConcrete(model))
      fail(
        'not-found',
        'V projektu není materiál Železobeton. Přidej ho z knihovny, nebo vyber jiný materiál věnce',
      );
    return {
      model: putElements(model, next),
    };
  },
});
