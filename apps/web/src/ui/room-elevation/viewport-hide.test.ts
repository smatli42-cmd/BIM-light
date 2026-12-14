// VO4 (připomínka uživatele 2026-12-14): klik na nadpis pohledu ho vybere a otevře nabídku, Delete ho odebere
// z výkresu (jeden příkaz, jeden krok Zpět), záhlaví vrátí skryté jednotlivě nebo všechny.
import { buildSample, findSample, roomElevationViewports, sequentialIds } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from './elevation-input.ts';
import { keyDown } from './elevation-keys.ts';
import { createNew } from '../infobox/CoveringDrawing.tsx';
import { hiddenOf, showViewport } from './viewport-actions.ts';

function setup() {
  // Bez DOM: klávesy kontrolují instanceof polí (cíl je null) – stačí libovolná třída.
  for (const n of ['HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement']) vi.stubGlobal(n, Object);
  const s = new Session(buildSample(findSample('vykres-obkladu')!, sequentialIds()));
  const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
  const v = new Viewport();
  v.resize(1600, 1000);
  v.zoomToBox(-6000, -8000, 14000, 4000, 20);
  return { s, id, v, input: new ElevationInput(s, id, v) };
}
const press = (s: Session, input: ElevationInput, key: string) =>
  keyDown(
    s,
    s.active,
    { key, code: '', target: null, preventDefault() {} } as unknown as KeyboardEvent,
    input,
  );

describe('VO4 výběr pohledů ve výkresu obkladu (okno)', () => {
  it('VO4 / 1: klik na nadpis pohledu B ho vybere s nabídkou, Delete ho odebere, Ctrl+Z vrátí', () => {
    const { s, id, v, input } = setup();
    const b = roomElevationViewports(s.model, id).find((x) => x.label === 'Pohled B')!;
    const title = v.toScreen({ x: (b.box.x0 + b.box.x1) / 2, y: b.box.y0 + 50 });
    input.down(title, 0);
    input.up();
    expect(s.elevationEdit.viewport?.key).toBe(b.key);
    expect(s.elevationEdit.viewport?.menu).toBeDefined();
    press(s, input, 'Delete');
    expect(s.model.roomElevations[id]?.hidden).toEqual([b.key]);
    expect(s.elevationEdit.viewport).toBeUndefined();
    s.undo();
    expect(s.model.roomElevations[id]?.hidden).toBeUndefined();
  });

  it('VO4 kontrola rozdílu: výběr výřezu patří svému výkresu – Delete v jiném výkresu nic neodebere', () => {
    const { s, id, v, input } = setup();
    const b = roomElevationViewports(s.model, id).find((x) => x.label === 'Pohled B')!;
    input.down(v.toScreen({ x: (b.box.x0 + b.box.x1) / 2, y: b.box.y0 + 50 }), 0);
    input.up();
    const res = s.run('roomElevation.duplicate', { roomElevationId: id });
    const other = res.ok ? res.created[0]! : '';
    press(s, new ElevationInput(s, other, v), 'Delete');
    expect(s.model.roomElevations[other]?.hidden).toBeUndefined();
    expect(s.model.roomElevations[id]?.hidden).toBeUndefined();
  });

  it('VO4 / 4: záhlaví vrátí skrytý pohled jednotlivě i všechny', () => {
    const { s, id } = setup();
    s.run('roomElevation.update', { roomElevationId: id, hidden: ['floor', 'legend'] });
    expect(hiddenOf(s, id).map((h) => h.label)).toEqual(['Podlaha', 'Legenda']);
    showViewport(s, id, 'floor');
    expect(hiddenOf(s, id).map((h) => h.label)).toEqual(['Legenda']);
    showViewport(s, id, null);
    expect(hiddenOf(s, id)).toEqual([]);
  });

  it('VO4 / 7: + Nový výkres obkladu založí vždy další úplný výkres s rozlišeným názvem', () => {
    const { s, id } = setup();
    const e = s.model.roomElevations[id]!;
    const room = s.model.rooms[e.roomId]!;
    createNew(s, room);
    createNew(s, room);
    const names = Object.values(s.model.roomElevations)
      .filter((x) => x.face === null)
      .map((x) => x.name);
    expect(names).toEqual([e.name, `${e.name} (2)`, `${e.name} (3)`]);
  });
});
