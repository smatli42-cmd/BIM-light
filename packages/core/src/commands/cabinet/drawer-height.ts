// Výška jednoho čela zásuvky v mm (maketa-menu-nabytku, Čela › Zásuvky různé): zbytek výšky přihrádky vezme spodní zásuvka;
// mění-li se spodní, rozdělí si zbytek ostatní v dosavadním poměru. Součet proto vždy sedí. Uloží se jako poměry.
import { drawerFaceHeights, frontFieldAt } from '../../cabinet/front-fields.ts';
import { MIN_DRAWER } from '../../cabinet/spaces.ts';
import type { Id } from '../../ids/index.ts';
import type { GridPath } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { FRONT_PATH } from './front-grid.ts';
import { cabinetSetFront } from './front-set.ts';
import { cabinetSetSpace } from './spaces.ts';
import { corpusOf, GROUP } from './shared.ts';

interface Params {
  cabinetId: Id;
  path: GridPath;
  fronts?: boolean;
  drawer: number;
  height: number;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Nové výšky odspodu: zásuvka `i` má `h`, součet zůstane. */
export function shareHeights(now: readonly number[], i: number, h: number): number[] {
  const sum = now.reduce((a, b) => a + b, 0);
  if (i > 0) {
    const others = now.reduce((a, b, k) => (k === i || k === 0 ? a : a + b), 0);
    return now.map((v, k) => (k === i ? h : k === 0 ? r1(sum - others - h) : v));
  }
  const old = sum - (now[0] as number);
  return now.map((v, k) => (k === 0 ? h : r1((v * (sum - h)) / old)));
}

export const cabinetSetDrawerHeight = defineCommand<Params>({
  name: 'cabinet.setDrawerHeight',
  label: 'Výška zásuvky',
  description:
    'Výška čela jedné zásuvky v mm: drawer = pořadí odspodu (1 = spodní), height = nová výška čela. Součet výšek ' +
    'přihrádky se nemění – zbytek vezme spodní zásuvka, u spodní si ho rozdělí ostatní. Stejné zásuvky vrátí ' +
    'cabinet.setSpace › drawerHeights null. fronts = true: path je pole nezávislých čel.',
  group: GROUP,
  examples: [{ cabinetId: 'CABINET_1', path: [0], drawer: 3, height: 140 }],
  params: S.object(
    {
      cabinetId: S.id,
      path: FRONT_PATH,
      fronts: { type: 'boolean', description: 'true = path je pole nezávislých čel (cabinet.fronts)' },
      drawer: { type: 'integer', minimum: 1, description: 'zásuvka odspodu, 1 = spodní' },
      height: S.number('výška čela (mm)', { minimum: 1 }),
    },
    ['cabinetId', 'path', 'drawer', 'height'],
  ),
  run(model, { cabinetId, path, fronts, drawer, height }, ctx) {
    const f = frontFieldAt(corpusOf(model, cabinetId), path, fronts);
    const now = f ? drawerFaceHeights(f) : [];
    if (!now.length) fail('invalid', 'V přihrádce nejsou zásuvky (cabinet.setSpace › front drawers)');
    if (drawer > now.length) fail('invalid', `drawer: přihrádka má jen ${now.length} zásuvek`);
    if (now.length < 2) fail('invalid', 'Jediná zásuvka zabírá celou přihrádku, její výška se nemění');
    const next = shareHeights(now, drawer - 1, height);
    const low = next.findIndex((v) => v < MIN_DRAWER);
    if (low >= 0)
      fail(
        'invalid',
        `Zásuvka ${low + 1} odspodu by měla ${Math.round(next[low] as number)} mm, nejméně je ${MIN_DRAWER}`,
      );
    const p = { cabinetId, path, drawerHeights: next };
    return fronts ? cabinetSetFront.run(model, p, ctx) : cabinetSetSpace.run(model, p, ctx);
  },
});
