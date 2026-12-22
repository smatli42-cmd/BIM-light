// AI scénář osazení do nábytku (základ 19, uživatel 2026-12-22): AI zjistí povolené volby, vloží umyvadlo zapuštěné,
// přepne ho pod desku, přečte otvor i náraz do zásuvky a napíše vlastní šablonu s osazením.
import { describe, expect, it } from 'vitest';
import { ROUND_BASIN } from '../samples/item-template-round.ts';
import { must, start } from './scenario-helpers.ts';

const T = 'základ 19 osazení';

interface TemplateRow {
  readonly id: string;
  readonly seating?: { readonly kinds: string[]; readonly default: string; readonly maxAbove?: number };
}
interface List {
  readonly types: {
    readonly id: string;
    readonly name: string;
    readonly seating?: { kind: string; allowed: string[] };
  }[];
  readonly items: {
    readonly id: string;
    readonly typeId: string;
    readonly cutouts?: { readonly width: number }[];
    readonly seatingClashes?: { readonly message: string }[];
  }[];
}

describe(`AI scénář: ${T}`, () => {
  it(`${T}: volby ze seznamu šablon, vložení, přepnutí typu, kolize a vlastní šablona`, () => {
    const c = start();
    const rows = c.ai.call<TemplateRow[]>('item.templates', {});
    const seat = (id: string) => rows.find((r) => r.id === id)?.seating;
    expect(seat('washbasinTop')).toMatchObject({ kinds: ['top', 'recessed', 'under'], default: 'top' });
    expect(seat('sink')).toMatchObject({ kinds: ['recessed', 'under'], maxAbove: 10 });
    expect(seat('grommet')).toEqual({ kinds: ['recessed'], default: 'recessed' });
    expect(seat('chair')).toBeUndefined();

    const [cabinet] = c.ai.call<string[]>('cabinet.create', {
      ...{ storeyId: c.storeyId, point: { x: 0, y: 0 }, top: 'rails' },
      ...{ width: 900, height: 760, depth: 600, plinth: 100 },
    });
    c.ai.call('worktop.create', { cabinetIds: [cabinet] });
    const at = { storeyId: c.storeyId, point: { x: 450, y: 490 } };
    const [id] = c.ai.call<string[]>('item.place', {
      ...{ template: 'washbasinTop', ...at, seating: { kind: 'recessed', above: 0 } },
    });
    const read = () => {
      const l = c.ai.call<List>('item.list', {});
      const item = must(l.items.find((x) => x.id === id));
      return { item, type: must(l.types.find((x) => x.id === item.typeId)) };
    };
    expect(read().type.seating).toMatchObject({ kind: 'recessed', above: 0 });
    expect(read().item.cutouts?.[0]?.width).toBeCloseTo(500, 0);

    c.ai.call('itemType.update', { typeId: read().type.id, seating: { kind: 'under' } });
    expect(read().item.cutouts?.[0]?.width).toBeLessThan(480);
    expect(read().type.name).toBe('Umyvadlová mísa – pod desku');
    expect(read().item.seatingClashes).toBeUndefined();
    c.ai.call('cabinet.setSpace', { cabinetId: cabinet, path: [], front: 'drawers' });
    expect(read().item.seatingClashes?.[0]?.message).toMatch(/zásuvk/);
    const bad = c.ai.raw('itemType.update', { typeId: read().type.id, seating: { kind: 'under', above: 5 } });
    expect(bad.error?.message).toMatch(/jen u zapuštěného/);

    // Druhé umyvadlo téhož typu jinak: jen tento kus, první zůstane pod deskou.
    const typeId = read().type.id;
    const [other] = c.ai.call<string[]>('item.place', {
      typeId,
      storeyId: c.storeyId,
      point: { x: 450, y: 490 },
    });
    c.ai.call('item.update', { itemId: other, seating: { kind: 'recessed' } });
    const l = c.ai.call<List>('item.list', {});
    const own = must(l.items.find((x) => x.id === other));
    expect(must(l.types.find((x) => x.id === own.typeId)).seating?.kind).toBe('recessed');
    expect(read().type).toMatchObject({ id: typeId, seating: { kind: 'under' } });
    c.ai.call('item.delete', { itemIds: [other] });

    // Vlastní šablona: bez osazení výpočet upozorní, s osazením ji jde vložit pod desku.
    c.ai.call('item.delete', { itemIds: [id] });
    const { seating: _, ...bare } = ROUND_BASIN;
    const notes = c.ai.call<{ notes?: string[] }>('itemTemplate.evaluate', { definition: bare }).notes;
    expect(notes?.join()).toMatch(/seating/);
    const definition = { ...bare, seating: { kinds: ['under', 'recessed'], above: 'výška / 5' } };
    const [template] = c.ai.call<string[]>('itemTemplate.create', { definition });
    const [mine] = c.ai.call<string[]>('item.place', { template, ...at });
    const row = must(c.ai.call<List>('item.list', {}).items.find((x) => x.id === mine));
    expect(row.cutouts?.[0]?.width).toBeCloseTo(420 - 28, -1);
  });
});
