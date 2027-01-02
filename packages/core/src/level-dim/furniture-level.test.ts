// Výška nábytku pro kótu se pamatuje mezi kroky dávky (docs/STAV-vykon.md): smí to, jen když výpočet nečte nic z toho,
// co se při kótování mění.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { DRAWN_PARTS } from '../memo/model-parts.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { trackModel } from '../solids-3d/scene-track.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { furnitureLevel } from './furniture-level.ts';

const P = 'STAV-vykon / dávka kót';
const scene = (key: string): Model =>
  key === 'kusy' ? kindsScene().model : buildSample(findSample(key)!, sequentialIds());

describe(`${P}: výška nábytku`, () => {
  it.each(['kusy', 'dum', 'calouneny-panel'])(
    `${P}: výška předmětu a pracovní desky nečte kóty, popisky, pohledy ani výkresy (%s)`,
    (key) => {
      const m = scene(key);
      const { model, reads } = trackModel(m);
      const ids = [...Object.keys(m.items), ...Object.keys(m.worktops)];
      const levels = ids.map((elementId) => furnitureLevel(model, { kind: 'edge', elementId, edge: 'top' }));
      expect(levels.some((z) => z !== null)).toBe(true);
      const parts = new Set([...reads.keys()].map((k) => k.split('/')[0]));
      expect(DRAWN_PARTS.filter((p) => parts.has(p))).toEqual([]);
    },
    60_000,
  );
});
