// Příkaz Zdvojit desku dělení (připomínka uživatele – 7): příčka / pevná police jako dvě desky vedle sebe
// (nulová nebo zadaná mezera), nebo zpět jedna deska. Platí pro všechny desky téhož dělení.
import type { CabinetSpace } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { nodeAt, replaceAt } from '../../panel-grid/edit.ts';
import type { GridPath, GridSplit } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';
import { change } from './spaces.ts';

export const cabinetDoubleBar = defineCommand<{
  cabinetId: Id;
  path: GridPath;
  double: boolean;
  gap?: number;
}>({
  name: 'cabinet.doubleBar',
  label: 'Zdvojit desku',
  description:
    'Desky dělení path (příčky nebo pevné police) skříně cabinetId: double = true dvě desky vedle sebe ' +
    '(dvě skříně v jednom korpusu, každá s vlastním bokem), gap = mezera mezi nimi v mm (výchozí 0); ' +
    'double = false zpět jedna deska. Skříň se nezvětší – přihrádky dělení se zúží o přidanou tloušťku.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      path: { type: 'array', items: { type: 'integer', minimum: 0 }, description: 'cesta k dělení' },
      double: { type: 'boolean', description: 'true = dvě desky, false = jedna' },
      gap: S.number('mezera mezi deskami (mm), výchozí 0', { minimum: 0, maximum: 200 }),
    },
    ['cabinetId', 'path', 'double'],
  ),
  run(model, { cabinetId, path, double, gap = 0 }) {
    return change(model, cabinetId, (root) => {
      const n = nodeAt(root, path);
      if (n.kind !== 'split')
        fail('invalid', 'Zdvojit jde deska dělení – path musí být dělení, ne přihrádka');
      if ((n as GridSplit<CabinetSpace>).bar === 0) fail('invalid', 'Dělení jen čela nemá desku');
      return replaceAt(root, path, (x) => {
        const { double: _, ...one } = x as GridSplit<CabinetSpace>;
        return double ? { ...one, bar: null, double: Math.max(0, gap) } : { ...one, bar: null };
      });
    });
  },
});
