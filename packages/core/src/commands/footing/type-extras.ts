// Zemnicí pásek a izolace základu v typu pasu (návrh základů kap. 4 a 6, etapa Z4).
import { DEFAULT_EARTH_STRIP, type EarthStrip, type FootingType } from '../../footing/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';

export interface Extras {
  earthStrip?: Partial<EarthStrip> | null;
  cover?: { id?: Id; materialId: Id; thickness: number }[] | null;
}

const NONE = { type: 'null' as const };

export const EXTRA_FIELDS = {
  earthStrip: {
    oneOf: [
      S.object(
        {
          name: { type: 'string' as const, description: 'materiál pásku; výchozí FeZn' },
          width: S.number('šířka (mm); výchozí 30', { minimum: 1, maximum: 200 }),
          thickness: S.number('tloušťka (mm); výchozí 4', { minimum: 0.5, maximum: 50 }),
          cover: S.number('krytí betonem od základové spáry (mm); výchozí 50', { minimum: 0, maximum: 1000 }),
        },
        [],
      ),
      NONE,
    ],
    description: 'zemnicí pásek v ose pasu ({} = FeZn 30 × 4, krytí 50); null = typ ho nemá',
  },
  cover: {
    oneOf: [
      {
        type: 'array' as const,
        items: S.object(
          {
            id: { type: 'string' as const, description: 'id vrstvy při úpravě; chybí = nová' },
            materialId: S.id,
            thickness: S.number('tloušťka (mm)', { minimum: 0.5, maximum: 1000 }),
          },
          ['materialId', 'thickness'],
        ),
      },
      NONE,
    ],
    description:
      'izolace základu pod vnějšími stěnami: vrstvy od zdiva ven (hydroizolace, XPS) od pasu po spodek stěny; null = žádná',
  },
};

/** Typ se zemnicím páskem a izolací podle zadání; neuvedené zůstane. */
export function withExtras(m: Model, t: FootingType, p: Extras, newId: IdGenerator): FootingType {
  if (t.shape === 'pad' && (p.earthStrip || p.cover?.length))
    fail('invalid', 'Zemnicí pásek a izolaci má jen typ pasu');
  const { earthStrip: oldStrip, cover: oldCover, ...rest } = t;
  const strip =
    p.earthStrip === undefined
      ? oldStrip
      : p.earthStrip && { ...(oldStrip ?? DEFAULT_EARTH_STRIP), ...p.earthStrip };
  const cover =
    p.cover === undefined
      ? oldCover
      : p.cover?.map((l) => {
          if (!m.materials[l.materialId]) fail('not-found', `Materiál ${l.materialId} neexistuje`);
          return { ...l, id: l.id ?? newId() };
        });
  const name = strip?.name.trim();
  if (strip && !name) fail('invalid', 'Zemnicí pásek potřebuje název materiálu');
  return {
    ...rest,
    ...(strip && name && { earthStrip: { ...strip, name } }),
    ...(cover?.length && { cover }),
  };
}
