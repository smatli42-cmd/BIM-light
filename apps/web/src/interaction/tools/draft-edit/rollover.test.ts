// Zvýraznění pod kurzorem (AutoCAD rollover; standard ručního kreslení 2.14, pokyn uživatele 2026-12-15:
// „Když jezdím myší nad čarami, tak se automaticky zvýrazňují, aby bylo dobře vidět, která se po kliknutí
// vybere, a po kliknutí zůstane zvýrazněná.“). Jedna služba SurfaceEdit pro papír, razítko, řez i Editor 2D.
import { describe, expect, it } from 'vitest';

const { Session } = await import('../../../session/session.ts');
const { newSymbol } = await import('../../../session/editor2d.ts');
const { Editor2DInput } = await import('../../editor2d/host.ts');

const T = 'standard-rucni-kresleni 2.14';

function setup() {
  const s = new Session();
  const blockId = newSymbol(s) ?? '';
  const line = (x: number) => {
    const r = s.run('draft.create', { blockId, shape: { kind: 'line', a: { x, y: 0 }, b: { x, y: 30 } } });
    if (!r.ok) throw new Error(r.error.message);
    return (r.created ?? [])[0] as string;
  };
  const a = line(10);
  const b = line(40);
  const h = new Editor2DInput(s, blockId);
  h.v.zoomToBox(-5, -5, 55, 35);
  const scr = (p: { x: number; y: number }) => h.v.toScreen(p);
  const lit = () => (h.draft.edit.preview()?.marked ?? []).map((d) => d.id);
  return { s, a, b, h, scr, lit };
}

describe(`${T}: čára pod kurzorem se zvýrazní dřív, než se klikne`, () => {
  it(`${T}: ve Výběru se zvýrazní čára pod kurzorem, mimo čáru nic`, () => {
    const { a, h, scr, lit } = setup();
    h.move(scr({ x: 10, y: 15 }), false, false);
    expect(lit()).toEqual([a]);
    h.move(scr({ x: 25, y: 15 }), false, false);
    expect(lit()).toEqual([]);
  });

  it(`${T}: po změně nástroje staré zvýraznění nesvítí (kontrola rozdílu)`, () => {
    const { s, h, scr, lit } = setup();
    h.move(scr({ x: 10, y: 15 }), false, false);
    s.setTool('draftLine');
    s.setTool('select');
    expect(lit()).toEqual([]);
  });

  it(`${T}: po kliknutí zůstane vybraná a Shift+klik přidá další`, () => {
    const { s, a, b, h, scr } = setup();
    h.down(scr({ x: 10, y: 15 }), 0, false, false);
    h.up();
    h.down(scr({ x: 40, y: 15 }), 0, true, false);
    h.up();
    expect(s.selection.drafts).toEqual([a, b]);
  });

  it(`${T}: v úpravě (Odsadit) se zvýrazní čára, kterou klik vybere`, () => {
    const { s, b, h, scr } = setup();
    s.setTool('draftOffset');
    h.move(scr({ x: 40, y: 15 }), false, false);
    expect(h.draft.edit.preview()?.marked.map((d) => d.id)).toContain(b);
  });

  it(`${T}: kóta v okně Editoru 2D – pod kurzorem a vybraná se zvýrazní stejně jako čáry`, () => {
    const { s, a, h, scr } = setup();
    const r = s.run('block.addDim', {
      blockId: h.block?.id,
      orientation: 'horizontal',
      a: { kind: 'base' },
      b: { kind: 'draft', draftId: a, vertex: 0 },
      offset: -10,
    });
    if (!r.ok) throw new Error(r.error.message);
    const dim = Object.values(h.block?.dims ?? {})[0];
    if (!dim) throw new Error('kóta chybí');
    const on = h.v.toWorld(scr({ x: 5, y: -10 }));
    expect(h.dims.markOf(dim, on)).toBe('hover');
    expect(h.dims.markOf(dim, { x: 30, y: 25 })).toBeNull();
    h.dims.selected = dim.id;
    expect(h.dims.markOf(dim, null)).toBe('select');
  });
});
