// Výběr dělicí čáry (návrh ovládání výkresu obkladu, Rozhodl Code 8): po Dělit je zase Výběr, klik na čáru ji
// vybere (ne rozdělí), panel výběru mění polohu a vazbu, Delete ji smaže jedním krokem Zpět.
import {
  buildSample,
  divisionFor,
  elevationOrigins,
  elevationParts,
  findSample,
  sequentialIds,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from './elevation-input.ts';
import { pickTool } from './ElevationTools.tsx';
import { currentFace, removeSelectedDivider } from './part-actions.ts';

function setup() {
  const s = new Session(buildSample(findSample('vykres-obkladu')!, sequentialIds()));
  const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
  const v = new Viewport();
  v.resize(1600, 1000);
  v.zoomToBox(-2000, -6000, 12000, 3000, 20);
  const input = new ElevationInput(s, id, v);
  const panel = elevationOrigins(s.model, id).find(
    (o) => o.key.includes(':') && !o.panel.openings.length,
  )!.panel;
  const at = (u: number, w: number) => v.toScreen({ x: panel.dx + u, y: panel.dy + w });
  return { s, id, input, panel, at };
}

describe('navrh-ovladani-vykresu-obkladu / Rozhodl Code 8: výběr dělicí čáry', () => {
  it('po Dělit klik na čáru čáru vybere, nerozdělí; Delete ji smaže (jeden krok Zpět)', () => {
    const { s, id, input, panel, at } = setup();
    s.elevationEdit.draw = 'divide';
    const mid = Math.round((panel.box.u0 + panel.box.u1) / 2);
    input.down(at(mid, 1000), 0, false, true);
    input.up();
    const n = elevationParts(s.model, id).length;
    input.down(at(mid, 1000), 0, false, true);
    input.up();
    expect(elevationParts(s.model, id)).toHaveLength(n);
    const f = s.selection.face!;
    expect(f.divider).toBe('d1');
    expect([f.wallId, f.side]).toEqual([panel.wallId, panel.side]);
    expect(removeSelectedDivider(s)).toBe(true);
    const room = s.model.rooms[f.roomId]!;
    expect(divisionFor(room, f.wallId, f.side).dividers).toEqual([]);
    expect(s.selection.face?.divider).toBeUndefined();
    s.undo();
    expect(divisionFor(s.model.rooms[f.roomId]!, f.wallId, f.side).dividers).toHaveLength(1);
  });

  it('panel výběru: covering.moveDivider jen s vazbou nechá čáru na místě', () => {
    const { s, id, input, panel, at } = setup();
    s.elevationEdit.draw = 'divide';
    input.down(at(1000, 1000), 0, true);
    input.up();
    const f = { roomId: s.model.roomElevations[id]!.roomId, wallId: panel.wallId!, side: panel.side! };
    const surface = `${f.wallId}:${f.side}`;
    const before = divisionFor(s.model.rooms[f.roomId]!, f.wallId, f.side).dividers[0]!;
    expect(before.at.from).toBe('start');
    const r = s.run('covering.moveDivider', { roomId: f.roomId, surface, dividerId: 'd1', from: 'end' });
    expect(r.ok).toBe(true);
    const after = divisionFor(s.model.rooms[f.roomId]!, f.wallId, f.side).dividers[0]!;
    expect(after.at.from).toBe('end');
    expect(after.at.d).toBe(Math.round(panel.box.u1 - panel.box.u0 - before.at.d));
  });

  it('kontrola-rozdilu VO: vybraná čára po Zpět z výběru vypadne (panel ukáže stěnu)', () => {
    const { s, input, panel, at } = setup();
    s.elevationEdit.draw = 'divide';
    const mid = Math.round((panel.box.u0 + panel.box.u1) / 2);
    input.down(at(mid, 1000), 0, false, true);
    input.up();
    input.down(at(mid, 1000), 0, false, true);
    input.up();
    const room = () => s.model.rooms[s.selection.face!.roomId]!;
    expect(currentFace(s, room())?.divider).toBe('d1');
    s.undo();
    const f = currentFace(s, room());
    expect(f?.divider).toBeUndefined();
    expect(f?.wallId).toBe(panel.wallId);
  });

  it('kontrola-rozdilu VO: Štětec (B) bez vybraného typu vezme první typ stěn, ne „bez úpravy“', () => {
    const { s } = setup();
    pickTool(s, 'brush');
    expect(typeof s.elevationEdit.brush).toBe('string');
  });
});
