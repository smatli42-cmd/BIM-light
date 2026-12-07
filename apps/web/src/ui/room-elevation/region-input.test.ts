// Krok C připomínek 2026-12-07: plochy přes zóny v okně výkresu obkladu – obdélník tažením, svislé dělení
// klikem, tažení hrany, klik = výběr / štětec, Esc; vše jedním příkazem = jeden krok Zpět.
import {
  buildSample,
  elevationOrigins,
  elevationRegions,
  findSample,
  sequentialIds,
  type RoomElevationPanel,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from './elevation-input.ts';

function setup() {
  const s = new Session(buildSample(findSample('vykres-obkladu')!, sequentialIds()));
  const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
  const v = new Viewport();
  v.resize(1600, 1000);
  v.zoomToBox(-2000, -6000, 12000, 3000, 20);
  const input = new ElevationInput(s, id, v);
  // Panel bez otvorů (přichycení jen k rohům, středu a hranám zón).
  const panel = elevationOrigins(s.model, id).find(
    (o) => o.key.includes(':') && !o.panel.openings.length,
  )!.panel;
  const scr = (p: RoomElevationPanel, u: number, w: number) => v.toScreen({ x: p.dx + u, y: p.dy + w });
  return { s, id, v, input, panel, scr };
}

describe('připomínky výkres obkladu 2026-12-07 / C: plochy na stěně v okně výkresu', () => {
  it('C11: „Plocha“ + tažení obdélníku = covering.addRegion, výběr nové plochy, konec kreslení, Zpět', () => {
    const { s, id, input, panel, scr } = setup();
    s.elevationEdit.draw = 'rect';
    s.elevationEdit.brush = 'cov-paint-white';
    expect(input.status(null)).toMatch(/Plocha: táhni obdélník/);
    const a = scr(panel, 400, 700);
    const b = scr(panel, 1000, 1300);
    input.down(a, 0, false, true);
    input.move(b, true);
    expect(input.regions.rect).not.toBeNull();
    input.up();
    const [r] = elevationRegions(s.model, id);
    expect(r!.region.typeId).toBe('cov-paint-white');
    expect(r!.span.u1 - r!.span.u0).toBeCloseTo(600, -1);
    expect(s.elevationEdit.draw).toBeUndefined();
    expect(s.selection.face?.region).toBe(r!.region.id);
    s.undo();
    expect(elevationRegions(s.model, id)).toEqual([]);
  });

  it('C12: svislé dělení klikem u rohu (přichytí se na roh / střed), tažení hrany, klik se štětcem obarví', () => {
    const { s, id, input, panel, scr } = setup();
    s.elevationEdit.draw = 'split';
    const mid = (panel.box.u0 + panel.box.u1) / 2;
    const at = scr(panel, mid + 3, 1000);
    input.move(at, false);
    expect(input.regions.at?.u?.label).toBe('střed stěny');
    input.down(at, 0);
    input.up();
    const r = elevationRegions(s.model, id)[0]!;
    expect(r.span.u0).toBeCloseTo(Math.round(mid), 0);
    expect(r.span.v1).toBeCloseTo(panel.box.v1);
    // Tažení levé hrany o 300 mm doleva (Alt = bez přichycení).
    const edge = scr(panel, r.span.u0, 1000);
    expect(input.cursor(edge)).toBe('ew-resize');
    input.down(edge, 0, false, true);
    input.move(scr(panel, r.span.u0 - 300, 1000), true);
    expect(input.previewModel()).not.toBeNull();
    input.up();
    expect(elevationRegions(s.model, id)[0]!.span.u0).toBeCloseTo(r.span.u0 - 300, -1);
    // Štětec: klik do plochy ji obarví.
    s.elevationEdit.brush = 'cov-paint-white';
    const inside = scr(panel, panel.box.u1 - 100, 500);
    input.down(inside, 0);
    input.up();
    expect(elevationRegions(s.model, id)[0]!.region.typeId).toBe('cov-paint-white');
    expect(s.selection.face?.region).toBe('p1');
  });

  it('C13: Esc během kreslení zruší kreslení bez příkazu', () => {
    const { s, id, input, panel, scr } = setup();
    s.elevationEdit.draw = 'rect';
    input.down(scr(panel, 400, 700), 0);
    input.move(scr(panel, 900, 1200), false);
    input.cancel();
    input.up();
    expect(s.elevationEdit.draw).toBeUndefined();
    expect(elevationRegions(s.model, id)).toEqual([]);
  });
});
