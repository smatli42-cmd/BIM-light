// Návrh pohled-steny-edit: myš na zónách výkresu obkladu – tah hranice přichytí výšku na celou řadu a puštění
// je jeden příkaz; klik na hranici bez tahu (malé přiblížení) zónu vybere; Ctrl = jen stěna.
import { buildSample, elevationZones, findSample, sequentialIds } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from './elevation-input.ts';

function setup() {
  const s = new Session(buildSample(findSample('pohled-steny-edit')!, sequentialIds()));
  const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
  const v = new Viewport();
  const input = new ElevationInput(s, id, v);
  const z = elevationZones(s.model, id).find((x) => x.panel.mark === 'A' && x.index === 1)!;
  const edge = v.toScreen({ x: z.x0 + 300, y: z.y1 });
  const room = () => s.model.rooms[z.roomId]!;
  return { s, v, input, z, edge, room };
}

describe('navrh-pohled-steny-edit 2: myš na zónách výkresu obkladu', () => {
  it('tah hranice se přichytí k celé řadě (1904) a puštění = jeden příkaz pro celou místnost', () => {
    const { s, v, input, edge, room } = setup();
    input.down(edge, 0);
    input.move({ x: edge.x, y: edge.y - 10 }, false);
    input.move({ x: edge.x, y: edge.y - 595 * v.s }, false);
    expect(input.zones.v).toBe(1904);
    expect(input.zones.snap?.label).toBe('celá řada 3');
    expect(input.previewModel()).not.toBeNull();
    input.up();
    expect(room().coverings?.wallZones?.[1]?.top).toBe(1904);
    s.undo();
    expect(room().coverings?.wallZones?.[1]?.top).toBe(1302);
  });

  it('Alt = bez přichycení po 1 mm; Ctrl = vlastní zóny jen stěny A', () => {
    const { input, edge, v, z, room } = setup();
    input.down(edge, 0, true);
    input.move({ x: edge.x, y: edge.y - 10 }, true);
    input.move({ x: edge.x, y: edge.y - 595 * v.s }, true);
    input.up();
    expect(room().coverings?.wallZones?.[1]?.top).toBe(1302);
    expect(room().coverings?.wallOverrides?.[`${z.wallId}:${z.side}`]?.[1]?.top).toBe(1897);
  });

  it('klik na hranici bez tahu vybere zónu pod ní (líc a index do info boxu)', () => {
    const { s, input, edge, z } = setup();
    input.down(edge, 0);
    input.up();
    expect(s.selection.face).toEqual({ roomId: z.roomId, wallId: z.wallId, side: z.side, zone: 1 });
  });
});

describe('navrh-pohled-steny-edit 2 / kontrola rozdílu: štětec na podlaze a stropu', () => {
  it('typ, který na podlahu nepatří (malba), podlahu nezmění; stěrka ano', () => {
    const { s, input } = setup();
    const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
    const floor = elevationZones(s.model, id).find((x) => x.place === 'floor')!;
    const room = () => s.model.rooms[floor.roomId]!;
    const before = room().coverings?.floor;
    input.zones.paint(floor, 'cov-paint-white', false);
    expect(room().coverings?.floor).toBe(before);
    const skim = Object.values(s.model.coveringTypes).find((t) => t.kind === 'skim')!;
    input.zones.paint(floor, skim.id, false);
    expect(room().coverings?.floor).toBe(skim.id);
  });
});
