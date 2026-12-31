// Šikmá dělicí čára ve výkresu obkladu (návrh dělení ploch D2, akceptační list D2-1, D2-7; standard ručního
// kreslení 2.4, 2.12): Dělit › mezerník do šikmého směru, dva kliky, číslo = délka, Esc zruší.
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
import { polarPoint } from './free-divide.ts';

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
  s.elevationEdit.draw = 'divide';
  s.elevationEdit.divideDir = 'free';
  const dividers = () => {
    const room = s.model.rooms[s.model.roomElevations[id]!.roomId]!;
    return divisionFor(room, panel.wallId!, panel.side!).dividers;
  };
  return { s, id, input, panel, at, dividers };
}

describe('navrh-deleni-ploch D2 / šikmá čára ve výkresu obkladu', () => {
  it('D2-1: dva kliky (bez přichycení) = šikmá čára přes díl, jeden krok Zpět, nástroj zpět na Výběr', () => {
    const { s, id, input, panel, at, dividers } = setup();
    const u1 = Math.round(panel.box.u1 * 0.7);
    input.down(at(300, 2300), 0, false, true);
    input.up();
    input.move(at(u1, 2500), true);
    input.down(at(u1, 2500), 0, false, true);
    input.up();
    expect(dividers()).toHaveLength(1);
    expect(dividers()[0]!.dir).toBe('free');
    expect(elevationParts(s.model, id).length).toBeGreaterThanOrEqual(2);
    expect(s.elevationEdit.draw).toBeUndefined();
    s.undo();
    expect(dividers()).toHaveLength(0);
  });

  it('návrhy 12-30 / B4: tlačítko Zpět ubere první bod šikmé čáry a projekt nechá', () => {
    const { s, input, at } = setup();
    const { model } = s;
    input.down(at(300, 2300), 0, false, true);
    input.up();
    s.undo();
    expect(input.regions.free.active).toBe(false);
    expect(s.model).toBe(model);
  });

  it('připomínka D2 (směr Dělit viditelně): stavový řádek říká aktivní směr a jak kreslit; mezerník = směr', () => {
    const { s, input, at } = setup();
    expect(input.status(at(300, 2300))).toMatch(
      /^Šikmo: klik = 1\. bod .*délka číslem, Tab = úhel .*mezerník = směr/,
    );
    input.down(at(300, 2300), 0, false, true);
    input.up();
    expect(input.status(at(900, 2400))).toMatch(/^Šikmo: klik = 2\. bod/);
    input.regions.free.cancel();
    s.elevationEdit.divideDir = 'h';
    expect(input.status(at(300, 2300))).toMatch(/^Vodorovně: .*mezerník = směr/);
    s.elevationEdit.divideDir = 'v';
    expect(input.status(at(300, 2300))).toMatch(/^Svisle: /);
  });

  it('kontrola rozdílu: změna směru tlačítkem (bez mezerníku) zahodí rozkreslenou šikmou čáru', () => {
    const { s, input, at } = setup();
    input.down(at(300, 2300), 0, false, true);
    input.up();
    expect(input.regions.free.active).toBe(true);
    s.elevationEdit.divideDir = 'v';
    expect(input.regions.freeOn).toBe(false);
    s.elevationEdit.divideDir = 'free';
    expect(input.regions.freeOn).toBe(true);
    expect(input.regions.free.active).toBe(false);
  });

  it('standard 2.4: po prvním bodu číslo = délka čáry, Enter potvrdí', () => {
    const { input, at, dividers } = setup();
    input.down(at(300, 2300), 0, false, true);
    input.up();
    input.move(at(1300, 2600), true);
    const k = (key: string) => input.regions.free.key({ key, shift: false, ctrl: false, alt: false });
    for (const c of '800') expect(k(c)).toBe(true);
    expect(input.regions.free.tracker()?.some((f) => f.value.includes('800'))).toBe(true);
    expect(k('Enter')).toBe(true);
    expect(dividers()).toHaveLength(1);
  });

  it('standard 2.12: Esc zruší rozkreslenou čáru (nic se nevytvoří)', () => {
    const { input, at, dividers } = setup();
    input.down(at(300, 2300), 0, false, true);
    input.up();
    expect(input.regions.free.key({ key: 'Escape', shift: false, ctrl: false, alt: false })).toBe(true);
    expect(input.regions.free.active).toBe(false);
    expect(dividers()).toHaveLength(0);
  });

  it('standard 2.2: úhel se přitáhne ke kroku 15° do 4°', () => {
    const p = polarPoint({ x: 0, y: 0 }, { x: 1000, y: 280 }); // 15,6° → 15°
    expect((Math.atan2(p.y, p.x) * 180) / Math.PI).toBeCloseTo(15, 5);
    const q = polarPoint({ x: 0, y: 0 }, { x: 1000, y: 400 }); // 21,8° → beze změny
    expect(q).toEqual({ x: 1000, y: 400 });
  });

  it('kontrola rozdílu D2 2026-12-14: změna nástroje zahodí rozkreslenou šikmou čáru', () => {
    const { s, input, at } = setup();
    input.down(at(300, 2300), 0, false, true);
    input.up();
    expect(input.regions.free.panel).not.toBeNull();
    s.elevationEdit.draw = 'rect';
    input.move(at(800, 2400), true);
    expect(input.regions.free.panel).toBeNull();
  });
});
