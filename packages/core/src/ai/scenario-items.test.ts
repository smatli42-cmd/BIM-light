// AI scénář – volný nábytek P1 (docs/navrh-volny-nabytek.md, STAV-predmety 8): jen JSON voláními zjistí šablony
// a rozsahy (item.templates), zařídí obývák (pohovka 2200, stůl se 4 židlemi, postel 1600), upraví jeden kus
// (typ se nemění), dostane českou chybu u nesmyslného parametru a vše ověří dotazem item.list.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Template {
  id: string;
  params: { key: string; default: unknown; min?: number; max?: number }[];
}
interface Listing {
  types: { id: string; mark: string; template: string; params: Record<string, unknown> }[];
  items: { id: string; typeId: string; params: Record<string, unknown>; size: { width: number } }[];
}

const P = 'STAV-predmety P1 8';

describe(`AI scénář: ${P} / volný nábytek`, () => {
  it(`${P} / obývák: pohovka 2200, stůl se 4 židlemi, postel 1600`, () => {
    const c = start();
    room(c);
    const templates = c.ai.call<Template[]>('item.templates', {});
    expect(templates.map((t) => t.id)).toEqual(['chair', 'table', 'sofa', 'bed']);
    const sofaWidth = must(
      must(templates.find((t) => t.id === 'sofa')).params.find((p) => p.key === 'width'),
    );
    expect(sofaWidth.max).toBeGreaterThanOrEqual(2200);

    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: { x, y } });
    const [sofa] = c.ai.call<string[]>('item.place', {
      template: 'sofa',
      ...at(3000, 3850),
      params: { width: 2200 },
    });
    const [table] = c.ai.call<string[]>('item.place', {
      template: 'table',
      ...at(1500, 1500),
      params: { chairs: 4 },
    });
    const [bed] = c.ai.call<string[]>('item.place', {
      template: 'bed',
      ...at(5850, 2000),
      rotation: -90,
      params: { mattressWidth: 1600 },
    });

    let list = c.ai.call<Listing>('item.list', { storeyId: c.storeyId });
    expect(list.items).toHaveLength(3);
    expect(list.types.map((t) => t.mark).sort()).toEqual(['L1', 'P1', 'S1']);
    expect(must(list.items.find((i) => i.id === sofa)).size.width).toBe(2200);
    expect(must(list.items.find((i) => i.id === bed)).size.width).toBe(1700);

    // Delší stůl jen u tohoto kusu – typ zůstává s výchozí délkou.
    c.ai.call('item.update', { itemId: table, params: { width: 2000, chairs: 6 } });
    list = c.ai.call<Listing>('item.list', { itemId: table });
    const t = must(list.types.find((x) => x.template === 'table'));
    expect(must(list.items[0]).params['chairs']).toBe(6);
    expect(t.params['width']).toBe(1600);

    // Nesmyslný parametr: česká chyba s rozsahem, model se nezmění.
    const bad = c.ai.raw('item.update', { itemId: sofa, params: { seats: 9 } });
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).toMatch(/Počet sedáků 9 mimo rozsah 1 – 4 ks/);

    const summary = c.ai.call<{ counts: Record<string, number> }>('project.summary', {});
    expect(summary.counts['items']).toBe(3);
  });
});
