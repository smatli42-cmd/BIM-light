// Dřez osazený pod desku: dutá vana s lemem (výchozí dřez je kreslený plným kvádrem, zespodu na desku ani dovnitř
// by nebylo vidět). Míry jako výchozí dřez, okraj lemu = spodní líc desky, otvor v desce = vnitřek vany.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import type { ItemParams, ItemShape } from '../types.ts';
import { num } from './spec.ts';

const mm = (key: string, value: number) => ({ key, label: key, unit: 'mm' as const, default: value });
const outer = (at: string | number, w: string, d: string) => ({
  at,
  contour: { roundRect: [w, d, 10] },
});

/** Tělesa dřezu pod deskou; `plan` = značka výchozího dřezu. */
export const underSink = (plan: (p: ItemParams) => ItemShape['plan']) =>
  builtinItemTemplate(
    {
      ...{ id: 'sinkUnder', name: 'Dřez pod desku', markPrefix: 'DŘ', ifcPredefined: 'SINK' },
      params: [mm('width', 600), mm('depth', 500), mm('bowl', 180)],
      roles: [{ key: 'body', label: 'tělo' }],
      parts: [
        {
          ...{ id: 'vana', name: 'Vana', role: 'body', x: 'width / 2', y: 'depth / 2', z: 0 },
          shape: {
            kind: 'loft',
            axis: 'z',
            sections: [
              outer(0, 'width - 72', 'depth - 72'),
              outer('bowl + 6', 'width - 72', 'depth - 72'),
              outer('bowl + 7', 'width', 'depth'),
              outer('bowl + 10', 'width', 'depth'),
            ],
            hollow: {
              sections: [
                outer('bowl + 10', 'width - 80', 'depth - 80'),
                outer(4, 'width - 80', 'depth - 80'),
              ],
            },
          },
        },
      ],
    },
    {
      size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'bowl') + 10 }),
      plan,
    },
  );
