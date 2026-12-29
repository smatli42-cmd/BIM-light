// Plocha místnosti je všude stejné číslo (zkušební stavby 2026-12-29, nález 2-4): 4 050 × 6 100 = 24,705 m² dával
// výkres a výpis 24,71, karta prvku, info box a nástroj 24,70 (zaokrouhlení binárního zlomku).
import { areaText, elementInfo } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { RoomTool } from '../interaction/tools/room-tool.ts';
import { Session } from '../session/session.ts';
import { card } from './hover-card-data.ts';

describe('zkušební stavby 2-4: plocha místnosti na půl centimetru čtverečního', () => {
  it('karta prvku i ukazatel nástroje dávají stejné číslo jako výkres', () => {
    const s = new Session();
    const base = { storeyId: s.storeyId, typeId: s.wallTypeId };
    const inside = { a: { x: 0, y: 0 }, b: { x: 4050, y: 6100 } };
    expect(s.run('wall.rectangle', { ...base, ...inside })).toMatchObject({ ok: true });
    const r = s.run('room.create', { storeyId: s.storeyId, point: { x: 2000, y: 3000 } });
    const info = elementInfo(s.model, (r.ok && r.created[0]) || '')!;
    expect(areaText(4050 * 6100)).toBe('24,71 m²');
    expect(card(info).head).toBe('24,71 m²');
    s.undo();
    const tool = new RoomTool(s);
    tool.move({ world: { x: 2000, y: 3000 } } as Parameters<RoomTool['move']>[0]);
    expect(JSON.stringify(tool.tracker?.() ?? tool.overlay())).toContain('24,71 m²');
  });
});
