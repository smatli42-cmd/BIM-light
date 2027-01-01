// AI scénář k Editoru typů stěn, desek a střech (docs/maketa-editor-typu-ostatni.md, kroky 1 a 2): nový typ ze
// vzoru, nástroje vrstvy, vlastní skladba, kopie pro vybrané kusy, náhrada při mazání, U. Jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  name: string;
  mark: string;
  compositionId: string;
  layers: { material: string; thickness: number }[];
  count?: number;
}

describe('AI scénář: typy stěn, desek a střech stejně jako v Editoru typů', () => {
  it('maketa-editor-typu-ostatni / 2.2: plochá střecha ze vzoru, rozdělit izolaci, vlastní skladba, U', () => {
    const c = start();
    const types = () => c.ai.call<Row[]>('slabType.list');
    const row = (id: string) => must(types().find((t) => t.id === id));
    const [flat] = c.ai.call<string[]>('slabType.create', { template: 'flat-warm-tapered' });
    const id = must(flat);
    c.ai.call('composition.splitLayer', { compositionId: row(id).compositionId, layerIndex: 2 });
    expect(row(id).layers.map((l) => l.thickness)).toEqual([200, 4, 80, 80, 20, 2]);
    const [copy] = c.ai.call<string[]>('slabType.duplicate', { typeId: id, name: 'Terasa', mark: 'S2' });
    c.ai.call('composition.makeOwn', { typeId: copy });
    c.ai.call('composition.copyLayer', { compositionId: row(must(copy)).compositionId, layerIndex: 5 });
    expect([row(id).layers.length, row(must(copy)).layers.length]).toEqual([6, 7]);
    const u = c.ai.call<{ u: number; place: string; missing: string[] }>('type.thermal', { typeId: id });
    expect(u.place).toBe('flat-roof');
    expect(u.u).toBeLessThan(0.3);
  });

  it('maketa-editor-typu-ostatni / 1: jen dvě stěny na kopii typu, smazání typu s náhradou, úklid', () => {
    const c = start();
    const walls = room(c);
    const rows = () => c.ai.call<{ id: string; usage: number }[]>('wallType.list');
    const from = must(rows().find((t) => t.usage > 0)).id;
    const [copy] = c.ai.call<string[]>('wallType.duplicate', { typeId: from, wallIds: walls.slice(0, 2) });
    expect(must(rows().find((t) => t.id === copy)).usage).toBe(2);
    c.ai.call('wallType.delete', { typeId: copy, replacementId: from });
    expect(must(rows().find((t) => t.id === from)).usage).toBe(4);
    c.ai.call('slabType.purgeUnused', {});
    c.ai.call('roofType.purgeUnused', {});
    expect(c.ai.call<Row[]>('slabType.list')).toHaveLength(1);
    const [r] = c.ai.call<string[]>('roofType.create', { template: 'sheet-180' });
    const [first] = c.ai.call<Row[]>('roofType.list');
    c.ai.call('roofType.delete', { typeId: must(first).id, replacementId: must(r) });
    expect(c.ai.call<Row[]>('roofType.list').map((t) => t.id)).toEqual([r]);
  });

  it('editor-typu-skladby / čára vrstvy: AI najde fólii ve skladbě střechy, dá jí čáru a zase ji zruší', () => {
    const c = start();
    interface Lined {
      id: string;
      layers: { thickness: number; line?: string }[];
    }
    const roof = () => must(c.ai.call<Lined[]>('roofType.list')[0]);
    const typeId = roof().id;
    const layerIndex = roof().layers.findIndex((l) => l.thickness <= 5);
    expect(layerIndex).toBeGreaterThanOrEqual(0);
    c.ai.call('roofType.updateLayer', { typeId, layerIndex, line: 'inner' });
    expect(
      roof()
        .layers.map((l) => l.line)
        .filter(Boolean),
    ).toEqual(['inner']);
    c.ai.call('roofType.updateLayer', { typeId, layerIndex, line: 'none' });
    expect(roof().layers.some((l) => l.line)).toBe(false);
  });

  it('editor-typu-skladby / pásy 7: sokl s ustoupením a zakončení založí a přečte AI jen příkazy', () => {
    const c = start();
    interface Band {
      name: string;
      height: number | null;
      thickness: number;
      recess: number;
      layers: { thickness: number; material: string; function: string }[];
    }
    const rows = () =>
      c.ai.call<{ id: string; name: string; bands: Band[]; wrapEnds: string; wrapOpenings: string }[]>(
        'wallType.list',
      );
    const [id] = c.ai.call<string[]>('wallType.create', { template: 'external-465', name: 'Se soklem' });
    const [xps] = c.ai.call<string[]>('material.load', { keys: ['insulation-xps'] });
    c.ai.call('wallType.addBand', { typeId: id, height: 500 });
    c.ai.call('wallType.updateLayer', { typeId: id, bandIndex: 0, layerIndex: 2, materialId: must(xps) });
    c.ai.call('wallType.setBand', { typeId: id, bandIndex: 0, height: 300, recess: 20 });
    c.ai.call('wallType.setWrap', { typeId: id, ends: 'interior', openings: 'none' });
    const row = () => must(rows().find((t) => t.id === id));
    expect(row()).toMatchObject({ wrapEnds: 'interior', wrapOpenings: 'none' });
    expect(row().bands.map((b) => [b.name, b.height, b.thickness, b.recess])).toEqual([
      ['Sokl', 300, 445, 20],
      ['Hlavní pás', null, 465, 0],
    ]);
    expect(must(row().bands[0]).layers[2]).toMatchObject({ material: 'Tepelná izolace XPS', thickness: 130 });
    c.ai.call('wallType.splitBand', { typeId: id, bandIndex: 0, height: 100 });
    c.ai.call('wallType.removeBand', { typeId: id, bandIndex: 1 });
    expect(row().bands.map((b) => b.height)).toEqual([100, null]);
  });
});
