// AI scénář: přesné odstupy nábytku přes dočasné kóty (pokyn uživatele 2026-12-22) jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Dims {
  dims: { side: string; value: number; other: { kind: string; id: string } }[];
  locked?: string;
}

describe('AI scénář: dočasné kóty nábytku', () => {
  it('AI zjistí odstupy pohovky a stolku a nastaví uličku 450 mm; stejný výsledek jako klik na číslo', () => {
    const c = start();
    const walls = room(c);
    const place = (template: string, x: number, y: number) =>
      must(c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x, y } })[0]);
    const sofa = place('sofa', 3000, 4000);
    const table = place('coffeeTable', 3000, 2000);
    const dims = (elementId: string) => c.ai.call<Dims>('furniture.tempDimensions', { elementId }).dims;
    const side = (id: string, s: string) => must(dims(id).find((d) => d.side === s));
    expect(walls).toContain(side(sofa, 'left').other.id);
    expect(dims(sofa).some((d) => d.side === 'back')).toBe(false);
    expect(side(table, 'back').other).toEqual({ kind: 'furniture', id: sofa });
    c.ai.call('furniture.setDistance', { elementId: table, side: 'back', value: 450 });
    expect(side(table, 'back').value).toBe(450);
    c.ai.call('furniture.setDistance', { elementId: sofa, side: 'left', value: 800 });
    expect(side(sofa, 'left').value).toBe(800);
    expect(c.ai.raw('furniture.setDistance', { elementId: sofa, side: 'back', value: 100 }).ok).toBe(false);
  });
});
