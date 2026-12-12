// Příkaz oplechování koruny stěny (STAV-plocha-strecha P2, akceptační list 3): wall.setCoping nastaví nebo
// zruší oplechování atiky. Chybějící hodnoty vezme ze stávajícího oplechování, jinak výchozí (50 / 50 mm, 3°,
// materiál Ocel – pozinkovaný plech, Rozhodl Code P2-3).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import {
  DEFAULT_COPING_OVERHANG,
  DEFAULT_COPING_SLOPE,
  MAX_COPING_OVERHANG,
  MAX_COPING_SLOPE,
  type WallCoping,
} from '../../parapet/types.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { WALL_IDS } from '../wall/shared.ts';

type CopingInput = Partial<WallCoping>;

/** Výchozí materiál plechu: Ocel, jinak první kov projektu. */
export function defaultCopingMaterial(model: Model): Id {
  const ms = Object.values(model.materials);
  const m = ms.find((x) => x.name === 'Ocel') ?? ms.find((x) => x.category === 'Kov');
  return m?.id ?? fail('not-found', 'Projekt nemá materiál pro plech (kov) – zadejte materialId');
}

function withCoping(model: Model, w: Wall, c: CopingInput | null): Wall {
  if (c === null) {
    const { coping: _c, ...rest } = w;
    return rest;
  }
  if (w.path.kind === 'arc' && Math.abs(w.path.bulge) > 1e-9)
    fail('invalid', 'Oplechování zatím umí jen přímá stěna');
  if (w.taper || w.outline) fail('invalid', 'Oplechování zatím umí jen stěna se stálou tloušťkou');
  const old = w.coping;
  const materialId = c.materialId ?? old?.materialId ?? defaultCopingMaterial(model);
  if (!model.materials[materialId]) fail('not-found', `Materiál ${materialId} neexistuje`);
  const coping: WallCoping = {
    materialId,
    outside: c.outside ?? old?.outside ?? DEFAULT_COPING_OVERHANG,
    inside: c.inside ?? old?.inside ?? DEFAULT_COPING_OVERHANG,
    slope: c.slope ?? old?.slope ?? DEFAULT_COPING_SLOPE,
  };
  return { ...w, coping };
}

const COPING_SCHEMA = S.object(
  {
    materialId: S.id,
    outside: S.number('přesah za vnější líc (mm)', { minimum: 0, maximum: MAX_COPING_OVERHANG }),
    inside: S.number('přesah za vnitřní líc ke střeše (mm)', { minimum: 0, maximum: MAX_COPING_OVERHANG }),
    slope: S.number('spád koruny do střechy (°)', { minimum: 0, maximum: MAX_COPING_SLOPE }),
  },
  [],
);

export const wallSetCoping = defineCommand<{ wallIds: Id[]; coping: CopingInput | null }>({
  name: 'wall.setCoping',
  label: 'Oplechování koruny',
  description:
    'Nastaví stěnám (atika ploché střechy, zídka) oplechování koruny: materiál plechu, přesah vně a dovnitř ' +
    `(mm, výchozí ${DEFAULT_COPING_OVERHANG} / ${DEFAULT_COPING_OVERHANG}) a spád koruny do střechy (°, výchozí ` +
    `${DEFAULT_COPING_SLOPE}). „Dovnitř“ = strana navázané ploché střechy. coping: {} = výchozí hodnoty, ` +
    'chybějící hodnoty zůstanou; coping: null oplechování zruší. Jen přímá stěna.',
  group: 'Stěna',
  params: S.object(
    {
      wallIds: WALL_IDS,
      coping: { oneOf: [COPING_SCHEMA, { type: 'null' }], description: 'oplechování; null = bez' },
    },
    ['wallIds', 'coping'],
  ),
  run(model, p) {
    const walls = p.wallIds.map((id) => wallOf(model, id));
    return {
      model: putElements(
        model,
        walls.map((w) => withCoping(model, w, p.coping)),
      ),
    };
  },
});
