// AI scénář výpis oken a dveří (pokyn uživatele 2026-12-26, akceptační list 8): „udělej výpis dveří s obrázky a dej ho
// na výkres“ – jen JSON voláními nástrojů, co jde v okně výkazu myší, jde i tady.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface SourceRow {
  source: string;
  picture?: { sides: { key: string }[]; dims: { key: string }[]; defaults: { scale: number } };
}
interface Content {
  drawings: { id: string; source: { id: string }; titleText: string; rect: { w: number; h: number } }[];
}

describe('AI scénář: výpis s obrázky', () => {
  it('vypis-oken 8: „udělej výpis dveří s obrázky a dej ho na výkres“', () => {
    const c = start();
    const walls = room(c);
    const door = (offset: number, mirror: boolean) =>
      c.ai.call('window.place', { wallId: must(walls[1]), template: 'dvere-1k', offset, mirror });
    door(500, false);
    door(2500, true);

    // Který zdroj obrázky umí a co jde zvolit, řekne dotaz.
    const sources = c.ai.call<SourceRow[]>('schedule.fields');
    const pic = must(sources.find((s) => s.source === 'doors')?.picture);
    expect(pic.sides.map((x) => x.key)).toEqual(['open', 'back']);
    expect(pic.defaults.scale).toBe(50);
    expect(sources.find((s) => s.source === 'walls')?.picture).toBeUndefined();

    const scheduleId = must(
      c.ai.call<string[]>('schedule.create', { source: 'doors', name: 'Výpis vnitřních dveří' })[0],
    );
    c.ai.call('schedule.update', { scheduleId, form: 'cards', picture: { scale: 25, dims: 'both' } });
    const table = c.ai.call<{ picture: string; rows: { kind: string; pictureOf?: string }[] }>(
      'schedule.table',
      {
        scheduleId,
      },
    );
    expect(table.picture).toBe('Schéma (ze strany otevírání)');
    expect(table.rows.filter((r) => r.kind === 'item' && r.pictureOf)).toHaveLength(2);

    const [sheetId] = c.ai.call<string[]>('sheet.placeSchedule', { scheduleId });
    const sheet = c.ai.call<Content>('sheet.drawings', { sheetId });
    expect(sheet.drawings).toHaveLength(1);
    expect(must(sheet.drawings[0])).toMatchObject({
      source: { id: scheduleId },
      titleText: 'Výpis vnitřních dveří',
    });
    // Dvě karty pod sebou místo vedle sebe.
    const drawingId = must(sheet.drawings[0]).id;
    c.ai.call('sheet.scheduleLayout', { sheetId, drawingId, perRow: 1 });
    const after = must(c.ai.call<Content>('sheet.drawings', { sheetId }).drawings[0]).rect;
    expect(after.h).toBeGreaterThan(must(sheet.drawings[0]).rect.h);
    // Kontrola okem: obrázek výkazu dá dotaz drawing.render.
    expect(c.ai.call<{ svg: string }>('drawing.render', { viewId: scheduleId }).svg).toContain(
      'stroke-dasharray',
    );
  });
});
