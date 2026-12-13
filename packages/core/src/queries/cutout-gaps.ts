// Dotaz cutout.gaps (připomínka uživatele 2026-12-13 / 2): odstupy výřezu od hran hostitele a od osy skříňky –
// tytéž hodnoty ukazují dočasné kóty a info box; AI z nich spočítá cutout.place.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { HOST_FIELDS, hostCutouts, type CutoutHost } from '../commands/cutout/host.ts';
import { cutoutGaps } from '../cutout/place.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

export const cutoutGapsQuery = defineQuery<CutoutHost & { cutoutId: string }, unknown>({
  name: 'cutout.gaps',
  label: 'Odstupy výřezu',
  description:
    'Odstupy výřezu cutoutId od hran pracovní desky nebo dílce: front / back / left / right (mm, od hrany ' +
    'výřezu k nejbližší hraně hostitele v soustavě skříňky pod výřezem) a axis (osa výřezu od osy skříňky, ' +
    '+ doprava). Změna: cutout.place, posun o rozměr cutout.move.',
  group: 'Nábytek',
  params: S.object({ ...HOST_FIELDS, cutoutId: { type: 'string', description: 'výřez (v1, v2…)' } }, [
    'cutoutId',
  ]),
  examples: [{ worktopId: 'WORKTOP_1', cutoutId: 'v1' }],
  run(m: Model, p) {
    const c =
      hostCutouts(m, p).find((x) => x.id === p.cutoutId) ??
      fail('not-found', `Výřez ${p.cutoutId} neexistuje`);
    return Object.fromEntries(cutoutGaps(m, p, c).map((g) => [g.side, g.value]));
  },
});
