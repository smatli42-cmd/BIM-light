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
});
