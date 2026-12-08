// Dělení ploch v okně výkresu obkladu (návrh dělení ploch 3.3; dřív krok C připomínek 2026-12-07): obdélník
// tažením, Dělit klikem, Shift+klik výběr více dílů, Sloučit, tažení čáry, štětec, Esc; každé = jeden krok Zpět.
import {
  buildSample,
  elevationOrigins,
  elevationParts,
  findSample,
  sequentialIds,
  type RoomElevationPanel,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from './elevation-input.ts';
import { mergeSelected } from './part-actions.ts';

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

const parts = (s: Session, id: string) => elevationParts(s.model, id);
const width = (r: { rects: readonly { x0: number; x1: number }[] }) =>
  Math.max(...r.rects.map((x) => x.x1)) - Math.min(...r.rects.map((x) => x.x0));

describe('navrh-deleni-ploch / 3.3 ovládání ve výkresu obkladu', () => {
  it('C11: „Plocha“ + tažení obdélníku = covering.addRegion, výběr nového dílu, konec kreslení, Zpět', () => {
    const { s, id, input, panel, scr } = setup();
    s.elevationEdit.draw = 'rect';
    s.elevationEdit.brush = 'cov-paint-white';
    expect(input.status(null)).toMatch(/Plocha: táhni obdélník/);
    input.down(scr(panel, 400, 700), 0, false, true);
    input.move(scr(panel, 1000, 1300), true);
    expect(input.regions.rect).not.toBeNull();
    input.up();
    const [r] = parts(s, id);
    expect(r!.part.typeId).toBe('cov-paint-white');
    expect(width(r!)).toBeCloseTo(600, -1);
    expect(s.elevationEdit.draw).toBeUndefined();
    expect(s.selection.face?.region).toBe(r!.part.id);
    s.undo();
    expect(parts(s, id)).toEqual([]);
  });

  it('Dělit: klik do pásu = čára přes pás (přichytí se na střed), pak Výběr (navrh-ovladani-vykresu-obkladu VO1); zamčený nástroj zůstane; Shift+klik vybere dva díly, Sloučit', () => {
    const { s, id, input, panel, scr } = setup();
    s.elevationEdit.draw = 'divide';
    const mid = (panel.box.u0 + panel.box.u1) / 2;
    const at = scr(panel, mid + 3, 1000);
    input.move(at, false);
    expect(input.regions.at?.u?.label).toBe('střed stěny');
    expect(input.regions.divideBox).not.toBeNull();
    input.down(at, 0);
    input.up();
    expect(s.elevationEdit.draw).toBeUndefined();
    const two = parts(s, id).filter((p) => p.wallId === panel.wallId);
    expect(two).toHaveLength(2);
    // Vodorovná čára přes levý díl, nástroj zamčený (L): zůstane Dělit.
    s.elevationEdit.draw = 'divide';
    s.elevationEdit.lock = true;
    s.elevationEdit.divideDir = 'h';
    input.move(scr(panel, mid / 2, 600), true);
    input.down(scr(panel, mid / 2, 600), 0, false, true);
    input.up();
    expect(parts(s, id).filter((p) => p.wallId === panel.wallId)).toHaveLength(3);
    expect(s.elevationEdit.draw).toBe('divide');
    delete s.elevationEdit.draw;
    // Klik + Shift+klik: dva sousední díly, Sloučit = jeden díl.
    input.down(scr(panel, mid / 2, 300), 0);
    input.up();
    input.down(scr(panel, mid / 2, 900), 0, false, false, true);
    input.up();
    expect([s.selection.face?.region, ...(s.selection.face?.parts ?? [])]).toHaveLength(2);
    mergeSelected(s);
    expect(parts(s, id).filter((p) => p.wallId === panel.wallId)).toHaveLength(2);
    s.undo();
    expect(parts(s, id).filter((p) => p.wallId === panel.wallId)).toHaveLength(3);
  });

  it('tažení dělicí čáry ji posune (náhled, kurzor), klik se štětcem obarví díl', () => {
    const { s, id, input, panel, scr } = setup();
    s.elevationEdit.draw = 'divide';
    const mid = Math.round((panel.box.u0 + panel.box.u1) / 2);
    input.down(scr(panel, mid, 1000), 0, false, true);
    input.up();
    delete s.elevationEdit.draw;
    const line = scr(panel, mid, 1000);
    expect(input.cursor(line)).toBe('ew-resize');
    input.down(line, 0, false, true);
    input.move(scr(panel, mid - 300, 1000), true);
    expect(input.previewModel()).not.toBeNull();
    input.up();
    const left = parts(s, id).find((p) => p.wallId === panel.wallId)!;
    expect(width(left)).toBeCloseTo(mid - 300 - panel.box.u0, -1);
    s.elevationEdit.brush = 'cov-paint-white';
    input.down(scr(panel, panel.box.u1 - 100, 500), 0);
    input.up();
    const right = parts(s, id).filter((p) => p.wallId === panel.wallId)[1]!;
    expect(right.part.typeId).toBe('cov-paint-white');
  });

  it('C13: Esc během kreslení zruší kreslení bez příkazu', () => {
    const { s, id, input, panel, scr } = setup();
    s.elevationEdit.draw = 'rect';
    input.down(scr(panel, 400, 700), 0);
    input.move(scr(panel, 900, 1200), false);
    input.cancel();
    input.up();
    expect(s.elevationEdit.draw).toBeUndefined();
    expect(parts(s, id)).toEqual([]);
  });
});
