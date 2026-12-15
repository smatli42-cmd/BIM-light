// AI scénář Editoru 2D (ED2b, docs/STAV-editor-2d.md, akceptační list ED2b): hladina s vlastnostmi čáry,
// kresba „Dle hladiny“ a změna hladiny – jen JSON voláními nástrojů, stejně jako panely Hladiny a Vlastnosti.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface LayerRow {
  id: string;
  name: string;
  line: { pen?: number; widthMm?: number; color?: string; lineType?: string };
  drafts: number;
}
interface BlockGet {
  items: {
    id: string;
    pen: number | null;
    color: string | null;
    lineType: string | null;
    annotationLayerId: string;
  }[];
}

describe('AI scénář: Editor 2D (ED2b) – hladiny', () => {
  it('STAV-editor-2d / ED2b 3, 7: nová hladina Osy (čerchovaná 0,18 modrá), čára Dle hladiny na ní', () => {
    const c = start();
    const [layerId] = c.ai.call<string[]>('annotationLayer.create', {
      name: 'Osy',
      pen: 2,
      color: '#1565c0',
      lineType: 'dash-dot',
    });
    const [blockId] = c.ai.call<string[]>('block.create', { name: 'Osový kříž' });
    const line = { kind: 'line', a: { x: -50, y: 0 }, b: { x: 50, y: 0 } };
    const [d] = c.ai.call<string[]>('draft.create', {
      blockId: must(blockId),
      shape: line,
      pen: null,
      color: null,
      lineType: null,
      annotationLayerId: must(layerId),
    });
    const got = c.ai.call<BlockGet>('block.get', { blockId: must(blockId) });
    expect(got.items[0]).toMatchObject({
      id: d,
      pen: null,
      color: null,
      lineType: null,
      annotationLayerId: layerId,
    });
    const layers = c.ai.call<{ layers: LayerRow[] }>('annotationLayer.list', {}).layers;
    expect(layers.find((l) => l.id === layerId)).toMatchObject({
      name: 'Osy',
      line: { pen: 2, widthMm: 0.18, color: '#1565c0', lineType: 'dash-dot' },
      drafts: 1,
    });
    c.ai.call('annotationLayer.setLine', { layerId: must(layerId), color: null });
    c.ai.call('annotationLayer.rename', { layerId: must(layerId), name: 'Osy konstrukce' });
    const after = c.ai.call<{ layers: LayerRow[] }>('annotationLayer.list', {}).layers;
    expect(after.find((l) => l.id === layerId)).toMatchObject({ name: 'Osy konstrukce', line: { pen: 2 } });
    expect(after.find((l) => l.id === layerId)?.line.color).toBeUndefined();
  });
});
