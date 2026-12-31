// Nástroj Skrýt čáru (docs/STAV-skryt-caru.md, příklady 1–7; standard ručního kreslení 2.1, 2.12): klik v půdorysu
// a v pohledu, kus mezi průsečíky a mezi dvěma body, vrácení klikem, Esc a Zpět po krocích.
import { hiddenLinesOf, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { hiddenLineLabel, hiddenLinesIn, hideLineState, toggleHiddenLines } from '../../session/hide-line.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { driveSection, sampleSession, sectionNamed } from '../../testing/section-driver.ts';

const R = 'STAV-skryt-caru';

/** Půdorys přízemí: obvodové stěny 8000 × 6000 uvnitř, příčka 125 u x = 5000, okna v jižní stěně. */
function plan() {
  const s = sampleSession('skryt-caru');
  s.viewport.resize(1200, 1000);
  const { controller, paint, ctx } = attachPlan(s);
  s.viewport.zoomToBox(-300, -300, 8300, 6300, 20);
  const px = (w: Vec2, more: object) => {
    const q = s.viewport.toScreen(w);
    return { ...at(q.x, q.y), ...more };
  };
  const move = (x: number, y: number, more: object = {}) => controller.move(px({ x, y }, more));
  const click = (x: number, y: number, more: object = {}) =>
    (['move', 'down', 'up'] as const).forEach((k) => controller[k](px({ x, y }, more)));
  const key = (k: string) => controller.key({ key: k, shift: false, ctrl: false, alt: false });
  const lines = () => hiddenLinesOf(s.model, s.viewId);
  const lengths = () => hiddenLinesIn(s, s.viewId).map((i) => Math.round(i.length));
  s.setTool('hideLine');
  return { s, move, click, key, lines, lengths, paint, ctx };
}

function facade() {
  const s = sampleSession('skryt-caru');
  const sec = sectionNamed(s.model, 'Východní');
  const d = driveSection(s, sec.id);
  s.setTool('hideLine');
  return { s, d, id: sec.id };
}

describe('Nástroj Skrýt čáru v půdorysu', () => {
  it(`${R} 1: najetí čáru zvýrazní, klik ji skryje, další klik vrátí; Zpět po krocích`, () => {
    const t = plan();
    const before = t.s.model;
    t.move(2500, 6000);
    const [lit] = t.s.tool.overlay().strong ?? [];
    expect(lit?.map((q) => Math.round(q.y))).toEqual([6000, 6000]);
    t.click(2500, 6000);
    expect(t.lines()).toHaveLength(1);
    // Nástroj běží dál: klik na skrytou ji vrátí.
    expect(t.s.tool.id).toBe('hideLine');
    t.move(2500, 6000);
    expect(t.s.tool.hint()).toBe('Kliknutím se skrytá čára vrátí.');
    t.click(2500, 6000);
    expect(t.lines()).toHaveLength(0);
    t.s.undo();
    expect(t.lines()).toHaveLength(1);
    t.s.undo();
    expect(t.s.model.views).toEqual(before.views);
  });

  it(`${R} 4: Shift skryje jen kus mezi průsečíky`, () => {
    const t = plan();
    t.click(2500, 6300);
    const [whole = 0] = t.lengths();
    t.s.undo();
    t.click(2500, 6000, { shift: true });
    const [part = 0] = t.lengths();
    expect(whole).toBe(8600);
    expect(part).toBeLessThan(5001);
  });

  it(`${R} 4: mezi dvěma body – dva kliky, délka u kurzoru, Esc vrátí první bod a pak nástroj skončí`, () => {
    const t = plan();
    hideLineState(t.s).extent = 'points';
    t.click(1000, 6300, { alt: true });
    expect(t.s.tool.drawing?.()).toBe(true);
    expect(t.lines()).toHaveLength(0);
    t.key('Escape');
    expect(t.s.tool.id).toBe('hideLine');
    expect(t.s.tool.drawing?.()).toBe(false);
    t.click(1000, 6300, { alt: true });
    t.move(2500, 6300, { alt: true });
    expect(t.s.tool.tracker()).toEqual([{ label: 'Délka', value: '1500', active: false }]);
    t.click(2500, 6300, { alt: true });
    expect(t.lengths()).toEqual([1500]);
    t.key('Escape');
    expect(t.s.tool.id).toBe('select');
  });

  it(`${R} 4: druhý klik do prvního bodu nic neskryje, řekne proč a začátek úseku nechá`, () => {
    const t = plan();
    hideLineState(t.s).extent = 'points';
    t.click(1000, 6300, { alt: true });
    t.click(1000, 6300, { alt: true });
    expect(t.lines()).toHaveLength(0);
    expect(t.s.tool.drawing?.()).toBe(true);
    expect(t.s.toasts.at(-1)?.text).toContain('Úsek nemá délku');
  });

  it(`${R} 4: konec úseku se přichytí ke konci čáry`, () => {
    const t = plan();
    hideLineState(t.s).extent = 'points';
    t.click(1000, 6300, { alt: true });
    t.click(-280, 6310);
    expect(t.lengths()).toEqual([1300]);
  });

  it(`${R}: klik vedle čáry nic neskryje a řekne to`, () => {
    const t = plan();
    t.click(2500, 3000);
    expect(t.lines()).toHaveLength(0);
    expect(t.s.toasts.length).toBeGreaterThan(0);
  });

  it(`${R} 7: skryté čáry kreslí okno jen s nástrojem, při Odhalit nebo po stisku Zobrazit`, () => {
    const t = plan();
    t.click(2500, 6300);
    const dashed = () => {
      const from = t.ctx.calls['setLineDash'] ?? 0;
      t.paint();
      return (t.ctx.calls['setLineDash'] ?? 0) - from;
    };
    t.s.setTool('select');
    const off = dashed();
    toggleHiddenLines(t.s, t.s.viewId);
    expect(dashed()).toBeGreaterThan(off);
    toggleHiddenLines(t.s, t.s.viewId);
    expect(dashed()).toBe(off);
  });
});

describe('Nástroj Skrýt čáru v řezu a pohledu', () => {
  it(`${R} 1, 3: klik na čáru mezi podlažími ji na pohledu skryje celou, štítek ji pojmenuje`, () => {
    const { s, d, id } = facade();
    d.move(6000, 3000);
    expect(d.overlay().strong).toHaveLength(1);
    d.click(6000, 3000);
    expect(d.names()).toEqual(['view.hideLine']);
    const [info] = hiddenLinesIn(s, id);
    expect(info?.length).toBe(6600);
    expect(info && hiddenLineLabel(s, info)).toContain('6,60 m');
    d.click(6000, 3000);
    expect(d.names()).toEqual(['view.unhideLines']);
    expect(hiddenLinesIn(s, id)).toHaveLength(0);
  });

  it(`${R}: pravé tlačítko nástroj ukončí, výběr prvků se nezmění`, () => {
    const { s, d } = facade();
    d.move(6000, 3000);
    d.press({ button: 2 });
    expect(s.tool.id).toBe('select');
    expect(s.selection.empty).toBe(true);
  });
});
