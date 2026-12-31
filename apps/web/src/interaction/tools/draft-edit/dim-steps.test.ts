// Kóta 2D v motoru úprav (standard ručního kreslení 2.20; kontrola rozdílu): klik na úchyt je bod, od kterého
// vede gumová čára a Shift (standard 2.2), i když krok kóty nese položku pod kurzorem.
import { dimValue } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import type { DraftEditEngine } from './engine.ts';

const { Session } = await import('../../../session/session.ts');
const { newSymbol } = await import('../../../session/editor2d.ts');
const { Editor2DInput } = await import('../../editor2d/host.ts');

const T = 'standard-rucni-kresleni 2.20';

describe(`${T}: kóta v motoru úprav`, () => {
  it(`${T}: po kliku na úchyt čáry vede od bodu gumová čára (lastPoint), jako u jiných úprav`, () => {
    const s = new Session();
    const blockId = newSymbol(s) ?? '';
    s.run('draft.create', { blockId, shape: { kind: 'line', a: { x: 10, y: 0 }, b: { x: 10, y: 30 } } });
    const h = new Editor2DInput(s, blockId);
    h.v.zoomToBox(-5, -5, 55, 35);
    s.setTool('draftDimAligned');
    h.down(h.v.toScreen({ x: 10, y: 0 }), 0, false, false);
    h.up();
    const engine = (h.draft.edit as unknown as { engine: DraftEditEngine }).engine;
    expect(engine.inputs).toHaveLength(1);
    expect(engine.lastPoint()).toEqual({ x: 10, y: 0 });
  });

  it('zpetna-vazba 2026-12-31: kóta 2D od prvního bodu jde ke kurzoru; do kresby se nic nezapíše', () => {
    const s = new Session();
    const blockId = newSymbol(s) ?? '';
    s.run('draft.create', { blockId, shape: { kind: 'line', a: { x: 10, y: 0 }, b: { x: 10, y: 30 } } });
    const h = new Editor2DInput(s, blockId);
    h.v.zoomToBox(-5, -5, 55, 35);
    s.setTool('draftDimAligned');
    h.down(h.v.toScreen({ x: 10, y: 0 }), 0, false, false);
    h.up();
    h.move(h.v.toScreen({ x: 42, y: 9 }), false, true);
    const engine = (h.draft.edit as unknown as { engine: DraftEditEngine }).engine;
    const dims = (m: typeof s.model | null) =>
      Object.values(m?.drafts ?? {}).flatMap((d) => (d.shape.kind === 'dim' ? [d.shape] : []));
    const [live] = dims(engine.preview());
    expect(live && Math.round(dimValue(live.dim, live.points))).toBe(32);
    expect(dims(s.model)).toEqual([]);
    expect(engine.inputs).toHaveLength(1);
  });

  it('standard-rucni-kresleni 2.21: dvojklik na kótu v okně Editoru 2D otevře pole okna; číslo posune čáru', () => {
    const s = new Session();
    const blockId = newSymbol(s) ?? '';
    const make = (x: number) => {
      const r = s.run('draft.create', { blockId, shape: { kind: 'line', a: { x, y: 0 }, b: { x, y: 30 } } });
      if (!r.ok) throw new Error(r.error.message);
      return (r.created ?? [])[0] as string;
    };
    const a = make(10);
    const b = make(40);
    const picks = [
      { point: { x: 10, y: 5 }, id: a },
      { point: { x: 40, y: 5 }, id: b },
    ];
    s.run('draft.dimension', { blockId, dim: 'linear', picks, at: { x: 25, y: 20 } });
    const h = new Editor2DInput(s, blockId);
    h.v.zoomToBox(-5, -5, 55, 35);
    h.move(h.v.toScreen({ x: 30, y: 20 }), false, false);
    h.dbl();
    // Pole čísla patří ploše okna (kreslí ho společná komponenta SurfaceFields, standard 2.21).
    expect(s.valueEdit?.surface).toBe(`block:${blockId}`);
    expect(s.valueEdit?.value).toBe('30');
    s.valueEdit?.commit('50');
    const shape = s.model.drafts[b]?.shape;
    expect(shape?.kind === 'line' && shape.a.x).toBe(60);
  });

  it('standard-rucni-kresleni 2.21: kóta bez vazby a bez bodu pod koncem – číslo text NEpřepíše, rozměr se nezmění', async () => {
    const { draftDimEdit } = await import('./dim-edit.ts');
    const s = new Session();
    const blockId = newSymbol(s) ?? '';
    const points = [
      { x: 0, y: 0 },
      { x: 33, y: 0 },
    ];
    const r = s.run('draft.dimension', { blockId, dim: 'aligned', points, at: { x: 10, y: 10 } });
    const id = r.ok ? ((r.created ?? [])[0] as string) : '';
    expect(draftDimEdit(s, id)?.apply(40)).toBe(false);
    const shape = s.model.drafts[id]?.shape;
    expect(shape?.kind === 'dim' && shape.text).toBeFalsy();
    expect(shape?.kind === 'dim' && shape.points[1]).toEqual({ x: 33, y: 0 });
  });

  it('chyba uživatele 2026-12-17 („v editoru profilu nefungují kóty“): skutečný dvojklik – stisky mezi nimi zhasnou zvýraznění, pole se přesto otevře a kóta profil protáhne', () => {
    const s = new Session();
    const r = s.run('profile.create', { template: 'vlys-70x20', name: 'Vlys' });
    const blockId = (r.ok && r.created?.[1]) || '';
    const poly = Object.values(s.model.drafts).find(
      (d) => d.owner.kind === 'block' && d.shape.kind === 'polyline',
    );
    const picks = [{ point: { x: 20, y: 0 }, id: poly?.id ?? null }];
    s.run('draft.dimension', { blockId, dim: 'aligned', picks, at: { x: 20, y: -15 } });
    const h = new Editor2DInput(s, blockId);
    h.v.zoomToBox(-10, -30, 80, 30);
    const q = h.v.toScreen({ x: 35, y: -15 });
    h.move(q, false, false);
    // Prohlížeč pošle mousedown, mouseup, mousedown, mouseup a pak dblclick – bez pohybu myši mezi nimi.
    for (let i = 0; i < 2; i++) {
      h.down(q, 0, false, false);
      h.up();
    }
    h.dbl();
    expect(s.valueEdit?.surface).toBe(`block:${blockId}`);
    expect(s.valueEdit?.value).toBe('70');
    s.valueEdit?.commit('80');
    const after = s.model.drafts[poly?.id ?? '']?.shape;
    const xs = after?.kind === 'polyline' ? after.path.points.map((p) => p.x) : [];
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(80, 6);
  });
});
