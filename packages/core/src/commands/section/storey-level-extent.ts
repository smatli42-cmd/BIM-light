// Konce úrovně podlaží v jednom pohledu (pokyn uživatele 2026-12-19, Revit 2D extents): tažením konce
// do strany se posune šipka i čára úrovně, každý konec zvlášť, jen v tomto řezu / pohledu. Model se nemění.
import type { Id } from '../../ids/index.ts';
import type { StoreyLevelExtent } from '../../section/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { putSection, sectionOf } from './section.ts';

type End = 'left' | 'right';

function withEnd(old: StoreyLevelExtent | undefined, end: End, x: number | null): StoreyLevelExtent | null {
  const { [end]: _drop, ...rest } = old ?? {};
  const next: StoreyLevelExtent = x === null ? rest : { ...rest, [end]: x };
  return next.left === undefined && next.right === undefined ? null : next;
}

export const sectionSetStoreyLevelExtent = defineCommand<{
  sectionId: Id;
  storeyId: Id;
  end: End;
  x: number | null;
}>({
  name: 'section.setStoreyLevelExtent',
  label: 'Konec úrovně podlaží',
  description:
    'Posune konec modré úrovně podlaží storeyId v řezu nebo pohledu sectionId do strany: end = left / right ' +
    '(levý / pravý konec), x = nová poloha konce po výkrese v mm (jako x0 / x1 z dotazu section.storeyLevels); ' +
    'null = zpět automaticky kousek za kresbu. Šipka s názvem a výškou jde s koncem. Úrovně jsou jen pomocné ' +
    'značky na obrazovce, do tisku nejdou.',
  group: 'Řezy a pohledy',
  params: S.object(
    {
      sectionId: S.id,
      storeyId: S.id,
      end: S.enumOf(['left', 'right'] as const, 'left | right'),
      x: {
        oneOf: [{ type: 'number' }, { type: 'null' }],
        description: 'poloha konce po výkrese v mm; null = automaticky',
      },
    },
    ['sectionId', 'storeyId', 'end', 'x'],
  ),
  run(model, p) {
    const s = sectionOf(model, p.sectionId);
    if (!model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    const { [p.storeyId]: old, ...others } = s.storeyLevelExtents ?? {};
    const next = withEnd(old, p.end, p.x);
    const all = next ? { ...others, [p.storeyId]: next } : others;
    const { storeyLevelExtents: _old, ...base } = s;
    return {
      model: putSection(model, Object.keys(all).length ? { ...base, storeyLevelExtents: all } : base),
    };
  },
});
