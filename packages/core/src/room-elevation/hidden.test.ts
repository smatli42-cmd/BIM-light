// VO4 (připomínka uživatele 2026-12-14): pohledy výkresu obkladu jde odebrat z výkresu a vrátit; model se
// nemění, legenda počítá jen viditelné pohledy, automatické rozmístění skryté vynechá.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { TILE_DRAWING_SCENE } from '../samples/scenes-vykres-obkladu.ts';
import { roomElevationList } from '../queries/room-elevations.ts';
import { roomTiling, tileCounts } from '../covering/tiles.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Model } from '../model/types.ts';
import { drawRoomElevation, roomElevationViewports } from './draw.ts';
import { hiddenViewports } from './hidden.ts';
import { elevationPanels } from './panels.ts';

function setup() {
  const ids = sequentialIds();
  const m = buildSample(TILE_DRAWING_SCENE, ids);
  const e = Object.values(m.roomElevations).find((x) => x.face === null)!;
  const room = m.rooms[e.roomId]!;
  const panels = elevationPanels(m, room, null, e.scale);
  const exec = (model: Model, name: string, params: Record<string, unknown>) => {
    const ed = new Editor(model, { registry: createCoreRegistry(), newId: ids });
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(r.error.message);
    return { model: ed.model, created: r.created };
  };
  const run = (model: Model, params: Record<string, unknown>) =>
    exec(model, 'roomElevation.update', { roomElevationId: e.id, ...params }).model;
  return { m, e, room, panels, run, exec };
}

const texts = (m: Model, id: string) =>
  drawRoomElevation(m, id).primitives.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
const box = (m: Model, id: string, label: string) =>
  roomElevationViewports(m, id).find((v) => v.label === label)?.box;
type Listed = { id: string; hidden: { key: string; label: string }[]; legend: { areaM2: number }[] };
const listed = (m: Model, id: string) =>
  (roomElevationList.run(m, {}) as Listed[]).find((x) => x.id === id) as Listed;

describe('VO4 výběr pohledů ve výkresu obkladu', () => {
  it('VO4 / 1: skrytý pohled B zmizí z kresby, C se posune na jeho místo, písmena zůstanou', () => {
    const { m, e, panels, run } = setup();
    const b = panels[1]!;
    const next = run(m, { hidden: [b.key] });
    const t = texts(next, e.id);
    expect(t).not.toContain('Pohled B');
    expect(t).toContain('Pohled C');
    expect(box(next, e.id, 'Pohled C')!.x0).toBeCloseTo(box(m, e.id, 'Pohled B')!.x0, 0);
    expect(roomElevationViewports(next, e.id).some((v) => v.key === b.key)).toBe(false);
  });

  it('VO4 / 1: orientační půdorys písmeno skrytého pohledu vynechá', () => {
    const { m, e, panels, run } = setup();
    const marks = (model: Model) =>
      drawRoomElevation(model, e.id)
        .primitives.filter((p) => p.source.role === 'písmeno stěny')
        .flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(marks(m)).toContain('B');
    const next = run(m, { hidden: [panels[1]!.key] });
    expect(marks(next)).not.toContain('B');
    expect(marks(next)).toContain('C');
  });

  it('VO4 / 2: legenda počítá jen viditelné pohledy, model a výkaz dlaždic se nemění', () => {
    const { m, e, room, panels, run } = setup();
    const walls = panels.filter((p) => p.place === 'wall').slice(1);
    const next = run(m, { hidden: [...walls.map((p) => p.key), 'floor'] });
    const area = (model: Model) => listed(model, e.id).legend.reduce((a, r) => a + r.areaM2, 0);
    expect(area(next)).toBeLessThan(area(m));
    expect(next.rooms).toBe(m.rooms);
    expect(tileCounts(roomTiling(next, room))).toEqual(tileCounts(roomTiling(m, room)));
  });

  it('VO4 / 3: skrytá podlaha – strop se posune doleva na její místo', () => {
    const { m, e, run } = setup();
    const next = run(m, { hidden: ['floor'] });
    expect(box(next, e.id, 'Podlaha')).toBeUndefined();
    expect(box(next, e.id, 'Strop')!.x0).toBeCloseTo(box(m, e.id, 'Podlaha')!.x0, 0);
  });

  it('VO4 / 4: dotaz ukáže skryté s popisem, hidden [] vrátí vše, Zpět = jeden příkaz', () => {
    const { m, e, panels, run } = setup();
    const next = run(m, { hidden: [panels[1]!.key, 'legend'] });
    expect(listed(next, e.id).hidden.map((h) => h.label)).toEqual(['Pohled B', 'Legenda']);
    expect(texts(next, e.id).some((t) => t.startsWith('Rozpiska') || t === 'Legenda')).toBe(false);
    const back = run(next, { hidden: [] });
    expect(back.roomElevations[e.id]!.hidden).toBeUndefined();
    expect(hiddenViewports(back, back.roomElevations[e.id]!)).toEqual([]);
  });

  it('VO4 / 5: poslední pohled skrýt nejde, neznámý klíč je chyba', () => {
    const { m, panels, run } = setup();
    expect(() => run(m, { hidden: panels.map((p) => p.key) })).toThrow(/aspoň jeden pohled/);
    expect(() => run(m, { hidden: ['nic'] })).toThrow(/nemá výřez/);
  });

  it('VO4 kontrola rozdílu: skrytý výřez nejde posunout, uložený posun mu zůstane pro návrat', () => {
    const { m, e, exec, run } = setup();
    const moved = exec(m, 'roomElevation.moveViewport', {
      roomElevationId: e.id,
      key: 'legend',
      by: { x: 500, y: 0 },
    }).model;
    const next = run(moved, { hidden: ['legend'] });
    const move = () =>
      exec(next, 'roomElevation.moveViewport', { roomElevationId: e.id, key: 'legend', by: { x: 1, y: 0 } });
    expect(move).toThrow(/odebraný z výkresu/);
    expect(run(next, { hidden: [] }).roomElevations[e.id]!.offsets?.['legend']).toEqual({ x: 500, y: 0 });
  });

  it('VO4 kontrola rozdílu: klíč zmizelé stěny se v seznamu skrytých neukáže a příkaz ho vypustí', () => {
    const { m, e, run } = setup();
    const stale: Model = {
      ...m,
      roomElevations: { ...m.roomElevations, [e.id]: { ...e, hidden: ['zmizela:ref/0', 'floor'] } },
    };
    expect(hiddenViewports(stale, stale.roomElevations[e.id]!).map((h) => h.label)).toEqual(['Podlaha']);
    expect(run(stale, { hidden: ['zmizela:ref/0', 'floor', 'legend'] }).roomElevations[e.id]!.hidden).toEqual(
      ['floor', 'legend'],
    );
  });

  it('VO4 / 7: nový výkres téže místnosti dostane rozlišený název „(2)“', () => {
    const { m, e, exec } = setup();
    const r = exec(m, 'roomElevation.create', { roomId: e.roomId });
    const r3 = exec(r.model, 'roomElevation.create', { roomId: e.roomId });
    expect(r.model.roomElevations[r.created[0]!]?.name).toBe(`${e.name} (2)`);
    expect(r3.model.roomElevations[r3.created[0]!]?.name).toBe(`${e.name} (3)`);
    expect(r3.model.roomElevations[r3.created[0]!]?.hidden).toBeUndefined();
  });
});
