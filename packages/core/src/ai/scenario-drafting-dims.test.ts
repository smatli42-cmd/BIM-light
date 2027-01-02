// AI scénář kót na 2D kresbě (připomínka uživatele 2026-12-01: „na čarách musí normálně fungovat kóty jako
// všude jinde“; docs/STAV-kresba-2d.md Rozhodl Code 11–13): kóta se k čáře váže, posun čáry ji přepočítá,
// změna čísla posune čáru; délka a poloměr oblouku; v řezu výšková kóta a kóta v řezu na body kresby.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Dim {
  id: string;
  value: number;
}

function setup() {
  const c = start();
  const draft = (shape: unknown, owner: Record<string, unknown> = { storeyId: c.storeyId }) =>
    must(c.ai.call<string[]>('draft.create', { ...owner, shape })[0]);
  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => draft({ kind: 'line', a, b });
  const dims = () => c.ai.call<Dim[]>('dimension.list');
  const edge = (ownerId: string, i = 0) => ({ outline: 'draft', ownerId, edge: i });
  return { ...c, draft, line, dims, edge };
}

describe('AI scénář: kóty na 2D kresbě (připomínka uživatele 2026-12-01)', () => {
  it('kóta mezi dvěma 2D čarami: posun čáry kótu přepočítá, číslo kóty čáru posune, smazání kótu smaže', () => {
    const c = setup();
    const a = c.line({ x: 0, y: 0 }, { x: 2000, y: 0 });
    const b = c.line({ x: 0, y: 1000 }, { x: 2000, y: 1000 });
    const [id] = c.ai.call<string[]>('dimension.create', {
      kind: 'linear',
      refs: [c.edge(a), c.edge(b)],
      viewId: c.viewId,
    });
    expect(c.dims()[0]?.value).toBe(1000);
    c.ai.call('selection.move', { draftIds: [b], vector: { x: 0, y: 500 } });
    expect(c.dims()[0]?.value).toBe(1500);
    c.ai.call('dimension.setValue', { dimensionId: id, value: 1200, moveRef: 1 });
    expect(c.dims()[0]?.value).toBe(1200);
    c.ai.call('draft.delete', { draftIds: [b] });
    expect(c.dims()).toEqual([]);
  });

  it('kóta k bodu 2D čáry a k líci stěny (konec čáry)', () => {
    const c = setup();
    c.ai.call('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 0, y: -2000 }, end: { x: 0, y: 2000 } },
    });
    const walls = c.ai.call<{ id: string }[]>('wall.list');
    const l = c.line({ x: 1000, y: 500 }, { x: 3000, y: 500 });
    c.ai.call('dimension.create', {
      kind: 'linear',
      refs: [
        { wallId: must(walls[0]).id, face: 'ref' },
        { outline: 'draft', ownerId: l, vertex: 0 },
      ],
      viewId: c.viewId,
    });
    expect(c.dims()[0]?.value).toBe(1000);
  });

  it('délka čáry, poloměr a délka oblouku; změna čísla změní čáru a oblouk', () => {
    const c = setup();
    const l = c.line({ x: 0, y: 0 }, { x: 2000, y: 0 });
    const arc = c.draft({ kind: 'arc', center: { x: 0, y: 3000 }, radius: 1000, start: 0, end: Math.PI / 2 });
    const [len] = c.ai.call<string[]>('dimension.create', {
      kind: 'length',
      ref: c.edge(l),
      viewId: c.viewId,
    });
    const [rad] = c.ai.call<string[]>('dimension.create', {
      kind: 'length',
      ref: c.edge(arc),
      measure: 'radius',
      viewId: c.viewId,
    });
    c.ai.call('dimension.create', { kind: 'length', ref: c.edge(arc), viewId: c.viewId });
    expect(c.dims().map((d) => d.value)).toEqual([2000, 1000, 1570.8]);
    c.ai.call('dimension.setValue', { dimensionId: len, value: 2500 });
    c.ai.call('dimension.setValue', { dimensionId: rad, value: 1500 });
    const rows = c.ai.call<{ id: string; length: number }[]>('draft.list');
    expect(rows.find((r) => r.id === l)?.length).toBe(2500);
    expect(rows.find((r) => r.id === arc)?.length).toBeCloseTo(1500 * (Math.PI / 2), 0);
  });

  it('řez: výšková kóta a svislá i vodorovná kóta v řezu na body 2D kresby řezu', () => {
    const c = setup();
    const [sec] = c.ai.call<string[]>('section.create', {
      start: { x: -1000, y: 2000 },
      end: { x: 7000, y: 2000 },
    });
    const sid = { sectionId: must(sec) };
    const d = c.draft({ kind: 'line', a: { x: 500, y: 0 }, b: { x: 2500, y: 3000 } }, sid);
    const targets = c.ai.call<{ ref: { kind: string } }[]>('levelDim.targets', sid);
    expect(targets.some((t) => t.ref.kind === 'draft')).toBe(true);
    c.ai.call('levelDim.create', { ...sid, ref: { kind: 'draft', draftId: d, vertex: 1 }, at: 3000 });
    const lv = c.ai.call<{ z: number; text: string }[]>('levelDim.list', sid);
    expect(lv[0]).toMatchObject({ z: 3000, text: '+3,000' });
    const p = (vertex: number) => ({ kind: 'draft', draftId: d, vertex });
    const s = (vertex: number) => ({ kind: 'side', elementId: d, side: 'draft', vertex });
    c.ai.call('sectionDim.create', { ...sid, a: p(0), b: p(1), offset: 4000 });
    c.ai.call('sectionDim.create', { ...sid, a: s(0), b: s(1), offset: -500 });
    const sd = () => c.ai.call<{ value: number }[]>('sectionDim.list', sid).map((x) => x.value);
    expect(sd()).toEqual([3000, 2000]);
    // Obrácený směr řezu překlopí kresbu i kóty (zkouška novinek 2. 1. 2027); dvakrát = původní stav.
    const before = c.ai.model().drafts[d];
    c.ai.call('section.update', { ...sid, direction: 'right' });
    expect(c.ai.model().drafts[d]?.shape).toMatchObject({ a: { x: 7500, y: 0 }, b: { x: 5500, y: 3000 } });
    expect(sd()).toEqual([3000, 2000]);
    c.ai.call('section.update', { ...sid, direction: 'left' });
    expect(c.ai.model().drafts[d]).toEqual(before);
    c.ai.call('draft.setVertex', { draftId: d, index: 1, point: { x: 3000, y: 2500 } });
    expect(sd()).toEqual([2500, 2500]);
    c.ai.call('draft.delete', { draftIds: [d] });
    expect(sd()).toEqual([]);
    expect(c.ai.call<unknown[]>('levelDim.list', sid)).toEqual([]);
  });
});
