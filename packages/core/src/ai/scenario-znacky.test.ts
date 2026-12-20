// AI scénář značek 2D (docs/navrh-znacky-2d.md kap. 14, Z1 příklad 8): AI založí značku, vloží ji, upraví,
// nahradí, zkopíruje do řezu a rozloží – stejnými příkazy jako nástroj Značka v programu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  blockId: string;
  name: string | null;
  category: string | null;
  angleDeg: number;
  mirrorH: boolean;
  mirrorV: boolean;
  bounds: { min: { x: number; y: number }; max: { x: number; y: number } } | null;
}

describe('AI scénář: značky 2D (navrh-znacky-2d / Z1 8)', () => {
  it('navrh-znacky-2d / Z1 8: symbol.place, update, replace, copyTo, explode a symbol.list', () => {
    const c = start();
    const [sever] = c.ai.call<string[]>('block.create', { name: 'Sever', purpose: 'symbol', units: 'paper' });
    c.ai.call('draft.create', {
      blockId: sever,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 0, y: 20 } },
    });
    const [strom] = c.ai.call<string[]>('block.create', {
      name: 'Strom – shora',
      purpose: 'symbol',
      units: 'model',
      category: 'sc-vegetation',
      direction: 'top',
    });
    c.ai.call('draft.create', {
      blockId: strom,
      shape: { kind: 'circle', center: { x: 0, y: 0 }, radius: 2000 },
    });
    const blocks = c.ai.call<{ blocks: { id: string; category?: string; uses?: number }[] }>(
      'block.list',
    ).blocks;
    expect(blocks.find((b) => b.id === strom)?.category).toBe('sc-vegetation');

    const [id] = c.ai.call<string[]>('symbol.place', {
      storeyId: c.storeyId,
      blockId: sever,
      at: { x: 1000, y: 0 },
    });
    const list = () => c.ai.call<{ symbols: Row[] }>('symbol.list', { storeyId: c.storeyId }).symbols;
    expect(list()).toHaveLength(1);
    expect(must(list()[0]).name).toBe('Sever');

    c.ai.call('symbol.update', { ids: [id], angleDeg: 90 });
    expect(must(list()[0]).angleDeg).toBe(90);
    // Zrcadlení podle obou os zvlášť a nezávisle (info box: Zrcadlit vodorovně / svisle).
    c.ai.call('symbol.update', { ids: [id], mirrorH: true });
    expect(must(list()[0])).toMatchObject({ mirrorH: true, mirrorV: false });
    c.ai.call('symbol.update', { ids: [id], mirrorV: true });
    expect(must(list()[0])).toMatchObject({ mirrorH: true, mirrorV: true });
    c.ai.call('symbol.update', { ids: [id], mirrorH: false, mirrorV: false });
    c.ai.call('symbol.replace', { ids: [id], blockId: strom });
    expect(must(list()[0]).category).toBe('sc-vegetation');
    expect(c.ai.raw('block.delete', { blockId: strom }).ok).toBe(false);

    const [sec] = c.ai.call<string[]>('section.create', {
      start: { x: -5000, y: 0 },
      end: { x: 5000, y: 0 },
    });
    c.ai.call('symbol.copyTo', { ids: [id], owners: [{ sectionId: sec }] });
    expect(c.ai.call<{ symbols: Row[] }>('symbol.list', { sectionId: sec }).symbols).toHaveLength(1);

    c.ai.call('symbol.explode', { ids: [id] });
    expect(list()).toHaveLength(0);
  });

  it('maketa-znacky-2d 1 (Z2): menu značek – kategorie, přesun, kopie a smazání stejnými příkazy jako okno Knihovna', () => {
    const c = start();
    const [sever] = c.ai.call<string[]>('block.create', { name: 'Sever', purpose: 'symbol', units: 'paper' });
    const [cat] = c.ai.call<string[]>('symbolCategory.create', { name: 'Orientace', kind: 'paper' });
    c.ai.call('block.update', { blockId: sever, category: cat });
    type Lib = {
      sections: { kind: string; categories: { id: string; count: number }[] }[];
      symbols: { id: string }[];
    };
    const lib = () => c.ai.call<Lib>('symbolLibrary.list');
    expect(must(lib().sections[0]).categories.find((k) => k.id === cat)?.count).toBe(1);
    c.ai.call('block.duplicate', { blockId: sever });
    expect(lib().symbols).toHaveLength(2);
    c.ai.call('symbolCategory.update', { categoryId: cat, name: 'Sever a měřítka' });
    c.ai.call('block.delete', { blockId: sever });
    expect(lib().symbols).toHaveLength(1);
  });
});
