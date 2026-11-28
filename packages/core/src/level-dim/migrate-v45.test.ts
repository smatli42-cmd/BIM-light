import { describe, expect, it } from 'vitest';
import { withLevelLayer } from '../style/presets/create.ts';
import { LEVEL_LAYER, SECTION_LAYER } from '../style/presets/defaults.ts';
import type { DisplaySettings } from '../style/types.ts';
import { fixture } from '../testing/fixture.ts';
import { projectV45toV46 } from './migrate-v45.ts';

type Dims = Record<string, { annotationLayerId: string }>;

function oldProject(extra: Record<string, unknown> = {}) {
  const f = fixture();
  const view = f.model.views[f.viewId]!;
  const display = withLevelLayer(f.model.display);
  const data = {
    display,
    views: f.model.views,
    levelDims: { a: { id: 'a', sectionId: 's', annotationLayerId: LEVEL_LAYER.id } },
    planLevelDims: {
      b: { id: 'b', storeyId: f.storeyId, annotationLayerId: LEVEL_LAYER.id },
      c: { id: 'c', storeyId: f.storeyId, annotationLayerId: 'vlastni' },
    },
    ...extra,
  };
  return { data, styleLayer: display.styles[view.styleId]?.defaultAnnotationLayerId };
}

describe('základ 9: migrace 45 → 46 (rozhodnutí uživatele 2026-11-28 / výškové kóty po stylech)', () => {
  it('rozhodnutí uživatele 2026-11-28 / výškové kóty: kóta v půdorysu do skupiny stylu prvního pohledu podlaží, v řezu do Řezy a pohledy, prázdná skupina pryč', () => {
    const { data, styleLayer } = oldProject();
    const out = projectV45toV46(data);
    expect((out['planLevelDims'] as Dims)['b']?.annotationLayerId).toBe(styleLayer);
    expect((out['planLevelDims'] as Dims)['c']?.annotationLayerId).toBe('vlastni');
    expect((out['levelDims'] as Dims)['a']?.annotationLayerId).toBe(SECTION_LAYER.id);
    const d = out['display'] as DisplaySettings;
    expect(d.layers[LEVEL_LAYER.id]).toBeUndefined();
    expect(Object.values(d.layerCombinations).some((c) => c.states[LEVEL_LAYER.id])).toBe(false);
  });

  it('rozhodnutí uživatele 2026-11-28 / výškové kóty: skupina s jinými anotacemi zůstane', () => {
    const { data } = oldProject({ dimensions: { x: { id: 'x', annotationLayerId: LEVEL_LAYER.id } } });
    const out = projectV45toV46(data);
    expect((out['display'] as DisplaySettings).layers[LEVEL_LAYER.id]).toBeDefined();
    expect((out['planLevelDims'] as Dims)['b']?.annotationLayerId).not.toBe(LEVEL_LAYER.id);
  });

  it('projekt bez skupiny Výškové kóty se nemění', () => {
    const f = fixture();
    const data = { display: f.model.display, planLevelDims: {} };
    expect(projectV45toV46(data)).toBe(data);
  });
});
