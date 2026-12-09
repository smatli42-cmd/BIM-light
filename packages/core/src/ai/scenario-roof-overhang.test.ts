// AI scénář (pokyn uživatele 2026-12-01, přesah střechy P1 + P2): vrstvy v přesahu a podbití jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  offset: number;
  eave: { thickness: number; placement: string } | null;
  gable: { thickness: number } | null;
  rafterWidth: number;
  layers: { index: number; material: string; overhang: string; auto: boolean; rafterMaterial?: string }[];
  soffits: { plane: number; kind: string; area: number }[];
}

describe('AI scénář: přesah střechy jen z části skladby (pokyn uživatele 2026-12-01)', () => {
  it('pokyn uživatele 2026-12-01 / presah-strechy: vrstvy v přesahu, podbití okapu a štítu', () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    const [roofId] = c.ai.call<string[]>('roof.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 6000 } },
      shape: 'gable',
      slope: 40,
      overhang: 500,
    });
    const q = () => c.ai.call<Row>('roof.overhang', { roofId });
    // Nový typ podbití nemá (fronta-pripominek PR1209-2), zapne se u typu.
    expect(q().soffits).toHaveLength(0);
    c.ai.call('roofType.setOverhang', { typeId, eave: {}, gable: {} });
    const r = q();
    expect(r.layers.map((l) => l.overhang)).toEqual([
      'stop',
      'stop',
      'rafters',
      'continue',
      'continue',
      'continue',
      'continue',
    ]);
    expect(r.soffits.map((s) => s.kind).sort()).toEqual(['eave', 'eave', 'gable', 'gable', 'gable', 'gable']);
    // Okap: 10 m × přesah 500 / cos 40° (rovnoběžně s krokvemi), štít v pásu 500 × šikmá délka do hřebene.
    const eave = must(r.soffits.find((s) => s.kind === 'eave'));
    expect(eave.area).toBeGreaterThan(6);
    c.ai.call('roofType.setLayerOverhang', { typeId, layerIndex: 2, overhang: 'continue' });
    expect(q().layers[2]).toMatchObject({ overhang: 'continue', auto: false });
    c.ai.call('roofType.setOverhang', {
      typeId,
      offset: -100,
      eave: { placement: 'horizontal', thickness: 25 },
    });
    expect(q()).toMatchObject({ offset: -100, eave: { thickness: 25, placement: 'horizontal' } });
    c.ai.call('roofType.setOverhang', { typeId, eave: null, gable: null });
    expect(q().soffits).toHaveLength(0);
    c.ai.call('roofType.setLayerOverhang', { typeId, layerIndex: 2, overhang: 'auto' });
    expect(q().layers[2]).toMatchObject({ overhang: 'rafters', auto: true, rafterMaterial: 'Dřevo' });
  });

  it('navrh-presah-krokve 8: AI nastaví „jen krokve“ s materiálem a šířku krajní krokve, dotaz vrátí skutečné', () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    const [roofId] = c.ai.call<string[]>('roof.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 6000 } },
      shape: 'gable',
      slope: 40,
      overhang: 500,
    });
    const q = () => c.ai.call<Row>('roof.overhang', { roofId });
    expect(q().rafterWidth).toBe(80);
    const mats = c.ai.call<{ id: string; name: string }[]>('material.list');
    const osb = must(mats.find((m) => m.name !== 'Dřevo' && m.name.length > 0));
    c.ai.call('roofType.setLayerOverhang', {
      typeId,
      layerIndex: 3,
      overhang: 'rafters',
      materialId: osb.id,
    });
    expect(q().layers[3]).toMatchObject({ overhang: 'rafters', auto: false, rafterMaterial: osb.name });
    c.ai.call('roofType.setLayerOverhang', { typeId, layerIndex: 3, overhang: 'auto', materialId: null });
    expect(q().layers[3]).toMatchObject({ overhang: 'continue', auto: true });
    expect(q().layers[3]?.rafterMaterial).toBeUndefined();
    c.ai.call('roofType.setOverhang', { typeId, rafterWidth: 100 });
    expect(q().rafterWidth).toBe(100);
  });
});
