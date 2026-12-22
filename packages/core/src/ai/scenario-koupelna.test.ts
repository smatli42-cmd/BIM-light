// AI scénář koupelny (docs/STAV-tvary-3d.md T5): AI zařídí koupelnu vestavěnými předměty – umyvadlo na desku samo
// dosedne na pracovní desku, WC zvedne poklop, umyvadlo posune osu odpadu i se sifonem.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const T = 'STAV-tvary-3d T5 / 9';

interface Row {
  readonly id: string;
  readonly size: { readonly width: number; readonly depth: number; readonly height: number };
  readonly cutouts?: readonly { readonly shape: string; readonly width: number }[];
}

describe(`AI scénář: ${T} – zařízení koupelny`, () => {
  it(`${T}: AI najde šablony v seznamu, vloží pět předmětů, zvedne poklop, posune odpad a přečte výkaz`, () => {
    const c = start();
    const [left] = room(c);
    const templates = JSON.stringify(c.ai.call('item.templates', {}));
    for (const key of ['washbasin', 'washbasinTop', 'wc', 'wcWall', 'bathtub'])
      expect(templates).toContain(`"${key}"`);

    const [cabinet] = c.ai.call<string[]>('cabinet.create', {
      ...{ wallId: left, point: { x: 200, y: 1000 } },
      ...{ width: 900, height: 690, depth: 500, plinth: 0 },
    });
    c.ai.call('worktop.create', { cabinetIds: [cabinet] });
    const place = (template: string, x: number, y: number, rotation = 0) =>
      must(
        c.ai.call<string[]>('item.place', { template, storeyId: c.storeyId, point: { x, y }, rotation })[0],
      );
    const row = (id: string) =>
      must(c.ai.call<{ items: Row[] }>('item.list', {}).items.find((r) => r.id === id));

    // Bez mount: šablona s otvorem odpadu si desku pod sebou najde sama.
    const top = place('washbasinTop', 260, 1000, 90);
    expect(row(top).cutouts?.[0]).toMatchObject({ shape: 'circle', width: 45 });

    const [wb, wc, wall] = [
      place('washbasin', 2000, 1000),
      place('wc', 3000, 1000),
      place('wcWall', 4000, 1000),
    ];
    place('bathtub', 2500, 3000);
    c.ai.call('item.update', { itemId: wall, params: { lid: 0 } });
    expect(row(wall).size).toMatchObject({ width: 360, depth: 530, height: 430 });
    c.ai.call('item.update', { itemId: wb, params: { drain: 500, width: 800 } });
    expect(row(wb).size.width).toBe(800);
    const bad = c.ai.raw('item.update', { itemId: wc, params: { drain: 600, height: 500 } });
    expect(bad.error?.message).toMatch(/osa odpadu musí být pod nádržkou/);
    expect(c.ai.call<{ source: string }[]>('schedule.fields').map((s) => s.source)).toContain('sanitary');
  });
});
