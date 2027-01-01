// Kontrola modelu: okno nebo dveře zasahují do věnce (docs/navrh-podkrovi-detaily.md 5). Program jen upozorní, sám nic
// neposouvá; otvor věnec v kresbě i výkazu přeruší.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingLevels, openingsOf } from '../opening/geometry.ts';
import { ringLevel } from '../ring-beam/level.ts';
import { pointAt } from '../geometry/index.ts';
import { pathLength } from '../geometry/index.ts';
import { allWalls } from '../wall/queries.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { CheckIssue } from './walls.ts';

/** Menší zásah (mm) je nepřesnost výpočtu. */
const EPS = 0.5;

export const checkRingBeams = (m: Model, storeyId?: Id): CheckIssue[] =>
  allWalls(m)
    .filter((w) => w.ringBeam && (!storeyId || w.storeyId === storeyId))
    .flatMap((w) => {
      const r = ringLevel(m, w);
      if (!r) return [];
      return openingsOf(m, w.id).flatMap((o): CheckIssue[] => {
        const { bottom, top } = openingLevels(m, o, w);
        const deep = Math.min(top, r.top) - Math.max(bottom, r.bottom);
        if (o.kind !== 'through' || deep <= EPS) return [];
        // Zeď přerušená v celé výšce (nadezdívka pod čelem vikýře): věnec tu končí se zdí, není co snížit.
        const h = wallHeight(m, w);
        if (!o.fill && bottom < h.bottom + 1 && top > h.top - 1) return [];
        return [
          {
            kind: 'openingInRing',
            wallIds: [w.id],
            at: pointAt(w.path, (o.offset + o.width / 2) / (pathLength(w.path) || 1)),
            message: `Otvor zasahuje ${Math.round(deep)} mm do věnce. Sniž ho, zmenši výšku věnce nebo zvyš zeď.`,
          },
        ];
      });
    });
