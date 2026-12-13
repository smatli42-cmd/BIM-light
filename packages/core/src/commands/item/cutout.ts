// Výřez v typu předmětu (E4e, navrh-editor-skrine 7.2 bod 4 a 7.5 / 4): rozměr výřezu je údaj typu, menší
// než obrys (lem leží na desce). Kusy typu na desce výřez přepočtou samy (cutout/follow.ts).
import { CUTOUT_MAX, CUTOUT_MIN, CUTOUT_SHAPES, type CutoutSpec } from '../../cutout/types.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, itemTypeOf, putItemType } from './shared.ts';

const size = (d: string) => S.number(d, { minimum: CUTOUT_MIN, maximum: CUTOUT_MAX });

export const itemTypeSetCutout = defineCommand<{ typeId: Id; cutout: CutoutSpec | null }>({
  name: 'itemType.setCutout',
  label: 'Výřez typu předmětu',
  description:
    'Nastaví výřez, který kusy typu udělají v pracovní desce nebo dílci skříně pod sebou (dřez, umyvadlo, ' +
    'varná deska): tvar rect / circle, rozměr width × depth (kruh: width = průměr), zaoblení radius, střed ' +
    'offset mm od zadní hrany předmětu, below = zapuštění spodku předmětu pod horní líc desky. null = bez výřezu.',
  group: GROUP,
  params: S.object(
    {
      typeId: S.id,
      cutout: {
        oneOf: [
          S.object(
            {
              shape: S.enumOf(CUTOUT_SHAPES, 'rect = obdélník, circle = kruh'),
              width: size('rozměr po šířce předmětu, u kruhu průměr (mm)'),
              depth: size('rozměr po hloubce (mm)'),
              radius: S.number('zaoblení rohů (mm)', { minimum: 0 }),
              offset: S.number('střed od zadní hrany předmětu (mm)', { minimum: 0 }),
              below: S.number('zapuštění pod horní líc desky (mm)', { minimum: 0 }),
            },
            ['shape', 'width', 'depth', 'radius', 'offset', 'below'],
          ),
          { type: 'null' },
        ],
      },
    },
    ['typeId', 'cutout'],
  ),
  run(model, { typeId, cutout }) {
    const t = itemTypeOf(model, typeId);
    if (cutout && cutout.radius > Math.min(cutout.width, cutout.depth) / 2)
      fail('invalid-params', 'cutout.radius: zaoblení nejvýš půl kratší strany výřezu');
    const { cutout: _, ...rest } = t;
    return { model: putItemType(model, cutout ? { ...rest, cutout: { ...cutout } } : rest) };
  },
});
