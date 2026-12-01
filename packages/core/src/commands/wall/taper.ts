// Příkazy: lichoběžníková stěna (Archicad Geometrie stěny „lichoběžníková“, STAV-steny-tvar). Tloušťky se
// zadávají celkem (v rovině řezu); mění se proměnná vrstva skladby, ostatní vrstvy zůstanou. Referenční čára
// stojí, šikmý je líc na straně tloušťky (u osy oba líce).
import type { Id } from '../../ids/index.ts';
import { putElements } from '../../model/update.ts';
import { taperFromTotals } from '../../wall/taper.ts';
import type { Wall } from '../../wall/types.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { WALL_IDS } from './shared.ts';

/** Stěna s lichoběžníkem podle celkových tlouštěk (null = zase rovná). */
export function withTaper(model: Parameters<typeof taperFromTotals>[0], w: Wall, start: number, end: number) {
  let taper;
  try {
    taper = taperFromTotals(model, w, start, end);
  } catch (e) {
    return fail('invalid', (e as Error).message);
  }
  const { taper: _old, ...rest } = w;
  return taper ? { ...rest, taper } : rest;
}

export const wallSetTaper = defineCommand<{ wallId: Id; thicknessStart: number; thicknessEnd: number }>({
  name: 'wall.setTaper',
  label: 'Lichoběžníková stěna',
  description:
    'Nastaví stěně různou tloušťku na začátku a na konci (lichoběžník v půdorysu, jako Archicad). ' +
    'Tloušťky jsou celkové (mm); mění se proměnná vrstva skladby (výchozí nosná), ostatní vrstvy ' +
    'zůstanou. Referenční čára stojí, šikmý je líc na straně tloušťky. Jen přímá stěna. Stejné tloušťky ' +
    'jako typ = zase rovná stěna.',
  group: 'Stěna',
  params: S.object(
    {
      wallId: S.id,
      thicknessStart: S.number('celková tloušťka na začátku (mm)', { exclusiveMinimum: 0 }),
      thicknessEnd: S.number('celková tloušťka na konci (mm)', { exclusiveMinimum: 0 }),
    },
    ['wallId', 'thicknessStart', 'thicknessEnd'],
  ),
  run(model, p) {
    const w = wallOf(model, p.wallId);
    if (w.path.kind === 'arc' && Math.abs(w.path.bulge) > 1e-9)
      fail('invalid', 'Lichoběžníková stěna může být jen přímá (jako v Archicadu)');
    return { model: putElements(model, [withTaper(model, w, p.thicknessStart, p.thicknessEnd)]) };
  },
});

export const wallRemoveTaper = defineCommand<{ wallIds: Id[] }>({
  name: 'wall.removeTaper',
  label: 'Rovná tloušťka',
  description: 'Zruší lichoběžník: stěna má zase tloušťku podle typu po celé délce.',
  group: 'Stěna',
  params: S.object({ wallIds: WALL_IDS }, ['wallIds']),
  run(model, p) {
    const walls = p.wallIds.map((id) => wallOf(model, id));
    const out = walls.map((w) => {
      const { taper: _t, ...rest } = w;
      return rest;
    });
    return { model: putElements(model, out) };
  },
});
