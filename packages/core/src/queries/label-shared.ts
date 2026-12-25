// Společné parametry a tvary odpovědí dotazů k popiskám.
import { S } from '../commands/schema.ts';
import type { Vec2 } from '../geometry/index.ts';
import { LABEL_TARGETS, type LabelSpot } from '../label/types.ts';

export const TARGET = S.enumOf(
  LABEL_TARGETS,
  'druh prvku: furniture = nábytek, window = okna, door = dveře, wall = stěny, footing = základy',
);
export const GROUP = 'Popisky';
export const r1 = (v: number) => Math.round(v * 10) / 10;

/** Místo popisky v parametru `place`; jen dveře mají místa dvě. */
export const placeOf = (s: LabelSpot) => (s === 'door.label' ? 'axis' : 'tag');
export const point = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });
