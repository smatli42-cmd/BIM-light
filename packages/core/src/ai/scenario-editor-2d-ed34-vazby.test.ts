// AI scénář vazeb kót 2D (ED4; kontrola rozdílu ED3/ED4, docs/STAV-editor-2d.md Rozhodl Code 37): kóta
// navázaná na kresbu se po přečíslování úseků odpojí, kopie bloku i symbol z výběru měří svou kresbu
// a vazba na cizí nebo chybějící kresbu se odmítne.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

type P = { x: number; y: number };
interface Row {
  id: string;
  annotationLayerId?: string;
  owner: { kind: string; blockId?: string };
  shape: { kind: string; radius?: number; refs?: { draftId?: string }[] };
  value?: number;
  linked?: boolean;
}

function setup() {
  const c = start();
  const owner = { storeyId: c.storeyId };
  const create = (shape: unknown, o: Record<string, string> = owner) =>
    must(c.ai.call<string[]>('draft.create', { ...o, shape })[0]);
  const all = () => c.ai.call<Row[]>('draft.list');
  const get = (id: string) => must(all().find((r) => r.id === id));
  return { ...c, owner, create, all, get };
}
const circle = (center: P, radius: number) => ({ kind: 'circle', center, radius });
const line = (a: P, b: P) => ({ kind: 'line', a, b });

describe('AI scénář: vazby kót 2D (ED4)', () => {
  it('navrh-editor-2d-2 / ED4 Rozhodl Code 37: Rozdělit kružnici → kóta se odpojí s hodnotou, jak byla vidět', () => {
    const c = setup();
    const k = c.create(circle({ x: 0, y: 0 }, 100));
    const [d] = c.ai.call<string[]>('draft.dimension', { dim: 'radius', of: [k], at: { x: 150, y: 50 } });
    c.ai.call('draft.update', { draftIds: [k], shape: circle({ x: 0, y: 0 }, 120) });
    expect(c.get(must(d))).toMatchObject({ value: 120, linked: true });
    c.ai.call('draft.break', { id: k, at: { x: 120, y: 0 }, at2: { x: 0, y: 120 } });
    expect(c.get(must(d))).toMatchObject({ value: 120, linked: false });
  });

  it('navrh-editor-2d-2 / ED4 Rozhodl Code 37: Duplikovat blok → kóta kopie měří kopii, změna kopie originál nemění', () => {
    const c = setup();
    const [blockId] = c.ai.call<string[]>('block.create', { name: 'Značka', purpose: 'symbol' });
    const o = { blockId: must(blockId) };
    const k = c.create(circle({ x: 0, y: 0 }, 20), o);
    const [d] = c.ai.call<string[]>('draft.dimension', { dim: 'radius', of: [k], at: { x: 30, y: 30 } });
    const [copy] = c.ai.call<string[]>('block.duplicate', { blockId: must(blockId) });
    const inCopy = c.all().filter((r) => r.owner.blockId === copy);
    const ck = must(inCopy.find((r) => r.shape.kind === 'circle')).id;
    const cd = must(inCopy.find((r) => r.shape.kind === 'dim'));
    expect(cd.shape.refs?.[0]?.draftId).toBe(ck);
    c.ai.call('draft.setDimValue', { id: cd.id, value: 35 });
    expect(c.get(ck).shape.radius).toBe(35);
    expect(c.get(k).shape.radius).toBe(20);
    expect(c.get(must(d)).value).toBe(20);
  });

  it('navrh-editor-2d-2 / ED4 Rozhodl Code 37: Blok z výběru → kóta symbolu měří kresbu symbolu, ne půdorys', () => {
    const c = setup();
    const k = c.create(circle({ x: 1000, y: 0 }, 50));
    const [d] = c.ai.call<string[]>('draft.dimension', { dim: 'diameter', of: [k], at: { x: 1060, y: 60 } });
    const [blockId] = c.ai.call<string[]>('block.fromSelection', {
      draftIds: [k, must(d)],
      base: { x: 1000, y: 0 },
    });
    const inBlock = c.all().filter((r) => r.owner.blockId === blockId);
    const bk = must(inBlock.find((r) => r.shape.kind === 'circle')).id;
    expect(must(inBlock.find((r) => r.shape.kind === 'dim')).shape.refs?.[0]?.draftId).toBe(bk);
  });

  it('navrh-editor-2d-2 / ED4: vazba kóty na kresbu jiného výkresu nebo na kótu se odmítne', () => {
    const c = setup();
    const [sheetId] = c.ai.call<string[]>('sheet.create', { name: 'Výkres' });
    const l = c.create(line({ x: 0, y: 0 }, { x: 50, y: 0 }), { sheetId: must(sheetId) });
    const dim = {
      kind: 'dim',
      dim: 'radius',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 20, y: 0 },
      ],
      refs: [{ draftId: l, edge: 0 }],
    };
    expect(() => c.create(dim)).toThrow(/stejnému výkresu/);
    expect(() => c.create({ ...dim, refs: [{ draftId: 'neni', edge: 0 }] })).toThrow(/neexistuje/);
  });

  it('navrh-editor-2d-2 / ED4 + ED2b: kóta a mnohoúhelník na zadané hladině (aktuální hladina nové kresby)', () => {
    const c = setup();
    const [layerId] = c.ai.call<string[]>('annotationLayer.create', { name: 'Kóty 2D detail' });
    const k = c.create(circle({ x: 0, y: 0 }, 100));
    const [d] = c.ai.call<string[]>('draft.dimension', {
      dim: 'radius',
      of: [k],
      at: { x: 150, y: 50 },
      annotationLayerId: must(layerId),
    });
    const [pg] = c.ai.call<string[]>('draft.polygon', {
      ...c.owner,
      center: { x: 500, y: 0 },
      radius: 50,
      sides: 5,
      annotationLayerId: must(layerId),
    });
    expect(c.get(must(d)).annotationLayerId).toBe(layerId);
    expect(c.get(must(pg)).annotationLayerId).toBe(layerId);
  });
});
