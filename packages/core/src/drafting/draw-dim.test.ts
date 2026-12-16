// Kresba kóty 2D: přepsaný text má na obrazovce značku (role primitiva; standard ručního kreslení 2.21).
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { DIM_TEXT_OVERRIDDEN } from './dim-text.ts';
import { drawDraftDim } from './draw-dim.ts';
import type { DraftItem, DraftShape } from './types.ts';

type Dim = Extract<DraftShape, { kind: 'dim' }>;
const g = { projectionPen: 1, lineColor: '#000000', lineType: 'solid' } as unknown as ResolvedEffect;

function roles(text?: string) {
  const m = createEmptyProject(sequentialIds());
  const shape: Dim = {
    kind: 'dim',
    dim: 'aligned',
    points: [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 1500, y: 500 },
    ],
    ...(text && { text }),
  };
  const d = { id: 'k', owner: { kind: 'storey', storeyId: 's' }, shape } as unknown as DraftItem;
  return drawDraftDim(m, d, shape, g, 1).flatMap((p) => (p.kind === 'text' ? [[p.source.role, p.text]] : []));
}

describe('standard-rucni-kresleni 2.21: přepsaný text kóty', () => {
  it('standard-rucni-kresleni 2.21: přepsaný text má roli značky (obrazovka ho podtrhne), skutečný ne; <> = hodnota', () => {
    expect(roles()).toEqual([['číslo kóty', '3000']]);
    expect(roles('cca <>')).toEqual([[DIM_TEXT_OVERRIDDEN, 'cca 3000']]);
  });
});
