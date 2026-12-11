// Šikmina skříně (připomínka uživatele 2026-12-11): odsazení od střechy, zaklopení a ruční šikmina se
// zámkem (základ 16). Zamknutí bez zadaných hodnot vezme současnou šikminu ze střechy; odemknutí ji vrátí
// ke střeše. Jeden příkaz = jeden krok Zpět.
import { cabinetBox } from '../../cabinet/frame.ts';
import { slopeFromRoof, slopeOf } from '../../cabinet/slope.ts';
import { SLOPE_LOWS, type ManualSlope, type SlopeLow } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

interface SlopeParams {
  cabinetId: Id;
  offset?: number;
  cover?: boolean;
  lock?: boolean;
  low?: SlopeLow;
  angle?: number;
  height?: number;
}

export const cabinetSetSlope = defineCommand<SlopeParams>({
  name: 'cabinet.setSlope',
  label: 'Šikmina skříně',
  description:
    'Šikmina skříně pod střechou: offset = odsazení od spodního líce střechy kolmo na střechu (mm), cover = ' +
    'zaklopit šikminu šikmým dílcem (role cover). Ruční šikmina se zámkem: lock true (bez dalších hodnot ' +
    'zamkne současnou šikminu ze střechy), low = nízká strana back / front / left / right, angle = sklon (°), ' +
    'height = výška šikminy na nízké straně nad spodkem skříně (mm); zadání low / angle / height zámek zapne. ' +
    'lock false = šikmina zase podle střechy.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      offset: S.number('odsazení šikminy od střechy (mm)', { minimum: 0 }),
      cover: { type: 'boolean', description: 'zaklopit šikminu' },
      lock: { type: 'boolean', description: 'true = ruční šikmina se zámkem, false = podle střechy' },
      low: S.enumOf(SLOPE_LOWS, 'nízká strana ruční šikminy'),
      angle: S.number('sklon ruční šikminy (°)', { minimum: 1, maximum: 85 }),
      height: S.number('výška ruční šikminy na nízké straně (mm)', { minimum: 0 }),
    },
    ['cabinetId'],
  ),
  run(model, { cabinetId, offset, cover, lock, ...manual }) {
    const c = cabinetOf(model, cabinetId);
    const s = slopeOf(c);
    const edit = Object.values(manual).some((v) => v !== undefined);
    let next: ManualSlope | null = s.manual;
    if (lock === false) next = null;
    else if (lock || edit) {
      const k = cabinetBox(c);
      const base = s.manual ??
        slopeFromRoof(model, c) ?? { low: 'back' as const, angle: 45, height: k.z + k.dz };
      next = { ...base, ...Object.fromEntries(Object.entries(manual).filter(([, v]) => v !== undefined)) };
    }
    const slope = {
      offset: offset ?? s.offset,
      cover: cover ?? s.cover,
      manual: next,
    };
    return { model: putCabinet(model, { ...c, slope }) };
  },
});
