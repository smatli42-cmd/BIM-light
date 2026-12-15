// Okno Editoru 2D (ED2, návrh Editor 2D -2, akceptační příklady 1–3): zkratky příkazového řádku, výzva
// s volbami, F-klávesy, bod vložení číslem, Hotovo / Zahodit.
import { describe, expect, it } from 'vitest';

const { Session } = await import('../../session/session.ts');
const { closeEditor2D, editor2dBlock, newSymbol, openEditor2D } = await import('../../session/editor2d.ts');
const { allAliases, resolveAlias } = await import('./aliases.ts');
const { CommandLine, promptOf } = await import('./command-line.ts');
const { Editor2DInput, Editor2DViewport } = await import('./host.ts');
const { parsePoint } = await import('./keys.ts');
const { toggleEditorLayer } = await import('../../session/editor2d-layers.ts');

const key = (k: string, o: Partial<KeyboardEvent> = {}) =>
  ({ key: k, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...o }) as KeyboardEvent;

function editor() {
  const s = new Session();
  const id = newSymbol(s) ?? '';
  return { s, id, h: new Editor2DInput(s, id) };
}

describe('navrh-editor-2d-2 ED2 3: příkazový řádek a zkratky AutoCADu', () => {
  it('navrh-editor-2d-2 ED2 3: O = Odsadit, F = Zaoblit, PL = Řetězová čára, velikost písmen nehraje roli', () => {
    expect(resolveAlias('O')).toMatchObject({ kind: 'tool', tool: 'draftOffset' });
    expect(resolveAlias('f')).toMatchObject({ kind: 'tool', tool: 'draftFillet' });
    expect(resolveAlias('pl')).toMatchObject({ kind: 'tool', tool: 'draftPolyline' });
    expect(resolveAlias('B')).toMatchObject({ kind: 'action', action: 'base' });
    expect(resolveAlias('QQQ')).toBeNull();
  });

  it('navrh-editor-2d-2 ED2 3: každá zkratka vede jen na jeden cíl', () => {
    const all = allAliases();
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBeGreaterThan(30);
  });

  it('navrh-editor-2d-2 ED2 3: prázdný Enter zopakuje poslední příkaz, neznámá zkratka se ohlásí', () => {
    const l = new CommandLine();
    expect(l.submit()).toEqual({ kind: 'none' });
    l.type('o');
    expect(l.submit()).toMatchObject({ kind: 'run', target: { tool: 'draftOffset' } });
    expect(l.submit()).toMatchObject({ kind: 'run', target: { tool: 'draftOffset' } });
    l.type('xyz');
    expect(l.submit()).toEqual({ kind: 'unknown', text: 'xyz' });
    expect(l.history.at(-1)).toContain('neznámý');
  });

  it('navrh-editor-2d-2 ED2 3: výzva „Vzdálenost <10>“ a volby ke kliknutí z nápovědy nástroje', () => {
    const p = promptOf('Klikni stranu [B = bodem, K = řetězová (zapnuto)]', [
      { label: 'Vzdálenost', value: '10', active: true },
    ]);
    expect(p.text).toBe('Klikni stranu · Vzdálenost <10>');
    expect(p.options).toEqual([
      { key: 'B', label: 'bodem', on: false },
      { key: 'K', label: 'řetězová', on: true },
    ]);
  });

  it('navrh-editor-2d-2 ED2 3: psaní O Enter v okně spustí Odsadit, výzva nese výchozí vzdálenost', () => {
    const { s, h } = editor();
    expect(h.key(key('o'))).toBe(true);
    expect(h.line.buffer).toBe('o');
    h.key(key('Enter'));
    expect(s.tool.id).toBe('draftOffset');
    h.key(key('f'));
    h.key(key(' '));
    expect(s.tool.id).toBe('draftFillet');
  });

  it('navrh-editor-2d-2 ED2 3: F8 přepne ortho, F3 přichytávání', () => {
    const { s, h } = editor();
    const ortho = s.screen.ortho;
    const snap = s.screen.snap;
    h.key(key('F8'));
    h.key(key('F3'));
    expect(s.screen.ortho).toBe(!ortho);
    expect(s.screen.snap).toBe(!snap);
  });
});

describe('navrh-editor-2d-2 ED2 1, 2, 5: okno, bod vložení, zoom', () => {
  it('navrh-editor-2d-2 ED2 2: bod vložení číslem „x;y“ na příkazovém řádku (block.setBase)', () => {
    const { s, id, h } = editor();
    h.key(key('b'));
    h.key(key('Enter'));
    expect(h.mode).toBe('base');
    for (const c of '12;-3,5') h.key(key(c));
    h.key(key('Enter'));
    expect(s.model.blocks[id]?.base).toEqual({ x: 12, y: -3.5 });
    expect(h.mode).toBe('draft');
    expect(parsePoint('1 2')).toEqual({ x: 1, y: 2 });
    expect(parsePoint('abc')).toBeNull();
  });

  it('navrh-editor-2d-2 ED2 5: zoom 0,02–200 px/mm (8 m recepce celá i detail 1 mm)', () => {
    const v = new Editor2DViewport();
    for (let i = 0; i < 200; i++) v.zoomAt({ x: 0, y: 0 }, 2);
    expect(v.s).toBe(200);
    for (let i = 0; i < 400; i++) v.zoomAt({ x: 0, y: 0 }, 0.5);
    expect(v.s).toBe(0.02);
  });

  it('navrh-editor-2d-2 ED2 1: Hotovo = jeden krok Zpět „Upravit blok“, Zahodit vrátí stav při otevření', () => {
    const { s, id } = editor();
    expect(editor2dBlock(s)).toBe(id);
    s.run('block.update', { blockId: id, name: 'Umyvadlo' });
    s.run('block.setBase', { blockId: id, point: { x: 5, y: 5 } });
    closeEditor2D(s, true);
    expect(editor2dBlock(s)).toBeNull();
    expect(s.model.blocks[id]?.name).toBe('Umyvadlo');
    s.undo();
    expect(s.model.blocks[id]?.name).not.toBe('Umyvadlo');
    s.redo();
    openEditor2D(s, id);
    s.run('block.update', { blockId: id, name: 'Omyl' });
    closeEditor2D(s, false);
    expect(s.model.blocks[id]?.name).toBe('Umyvadlo');
  });

  it('navrh-editor-2d-2 ED2 1 / kontrola rozdílu: blok smazaný při otevřeném okně zavře okno i hranici Zpět', async () => {
    const { undoFloor } = await import('../../session/history.ts');
    const { s, id } = editor();
    expect(undoFloor(s)).not.toBeNull();
    s.run('block.delete', { blockId: id });
    expect(undoFloor(s)).toBeNull();
    expect(editor2dBlock(s)).toBeNull();
    s.undo();
    expect(s.model.blocks[id]).toBeTruthy();
    expect(editor2dBlock(s)).toBeNull();
  });
});

describe('STAV-editor-2d / ED2b 8: oko a zámek hladiny v okně Editoru 2D', () => {
  function lineOnLayer() {
    const e = editor();
    const r = e.s.run('draft.create', {
      blockId: e.id,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 20, y: 0 } },
    });
    const id = (r.ok && r.created?.[0]) || '';
    const layer = e.s.model.drafts[id]!.annotationLayerId;
    return { ...e, did: id, layer };
  }
  function boxSelect(e: ReturnType<typeof lineOnLayer>) {
    e.s.setTool('select');
    const a = e.h.v.toScreen({ x: -10, y: -10 });
    const b = e.h.v.toScreen({ x: 30, y: 10 });
    e.h.down(a, 0, false, false);
    e.h.move({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, false, false);
    e.h.move(b, false, false);
    e.h.up();
  }

  it('STAV-editor-2d / ED2b 8: výběr oknem vybere kresbu odemčené hladiny', () => {
    const e = lineOnLayer();
    boxSelect(e);
    expect(e.s.selection.drafts).toEqual([e.did]);
  });

  it('kontrola rozdílu ED2b: výběr oknem nevybere kresbu zamčené ani skryté hladiny', () => {
    const e = lineOnLayer();
    toggleEditorLayer(e.s, 'locked', e.layer);
    boxSelect(e);
    expect(e.s.selection.drafts).toEqual([]);
    toggleEditorLayer(e.s, 'locked', e.layer);
    toggleEditorLayer(e.s, 'hidden', e.layer);
    boxSelect(e);
    expect(e.s.selection.drafts).toEqual([]);
  });
});
