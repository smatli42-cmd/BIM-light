// Nástroj Kaslík na trám (navrh-rovny-podhled.md, příklady 2 a 9): klik na trám, víc trámů se Shiftem, osa bez trámu a výběr
// kaslíku klikem na jeho hranu.
import { buildSample, elementInfo, findSample, sequentialIds, solvedBoxes, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { card } from '../../ui/hover-card-data.ts';

const P = 'navrh-rovny-podhled';

/** Ukázka bez kaslíků: trám v lomu a dřevěný trám s dvěma ocelovými profily (osa y 4 000). */
function setup() {
  const s = new Session(buildSample(findSample('kaslik')!, sequentialIds()));
  s.run('beamBox.delete', { beamBoxIds: Object.keys(s.model.beamBoxes) });
  s.viewport.resize(1200, 1000);
  const plan = attachPlan(s);
  s.viewport.zoomToBox(5000, 3000, 9000, 5000, 20);
  const px = (w: Vec2, shift: boolean) => ({
    ...at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y),
    shift,
  });
  const click = (x: number, y: number, shift = false) =>
    (['move', 'down', 'up'] as const).forEach((k) => plan.controller[k](px({ x, y }, shift)));
  const key = (k: string) => plan.controller.key({ key: k, shift: false, ctrl: false, alt: false });
  const boxes = () => solvedBoxes(s.model);
  return { s, click, key, boxes };
}

describe(`${P} / nástroj Kaslík na trám`, () => {
  it(`${P} 9: klik na trám ho obloží, jedno Zpět kaslík odebere`, () => {
    const t = setup();
    t.s.setTool('beamBox');
    t.click(7000, 4000);
    expect(t.boxes()).toHaveLength(1);
    expect(t.boxes()[0]?.box.host).toMatchObject({ kind: 'beams' });
    t.s.undo();
    expect(t.boxes()).toHaveLength(0);
  });

  it(`${P} 2: trám a dva profily se Shiftem a Enter = jeden společný kaslík`, () => {
    const t = setup();
    t.s.setTool('beamBox');
    for (const y of [4000, 3890, 4110]) t.click(7000, y, true);
    expect(t.boxes()).toHaveLength(0);
    t.key('Enter');
    const [box, more] = t.boxes();
    expect(more).toBeUndefined();
    expect(box?.box.host).toMatchObject({ beamIds: expect.objectContaining({ length: 3 }) });
    expect(Math.round(box?.width ?? 0)).toBe(308);
  });

  it(`${P}: kde trám není, kaslík se nakreslí osou; délka jde napsat a Zpět uprostřed vezme jen začátek`, () => {
    const t = setup();
    t.s.setTool('beamBox');
    const before = t.s.model;
    t.click(6000, 4600);
    expect(t.s.tool.drawing?.()).toBe(true);
    t.key('Escape');
    expect(t.s.tool.drawing?.()).toBe(false);
    expect(t.s.model).toBe(before);
    t.click(6000, 4600);
    [...'2000'].forEach(t.key);
    t.key('Enter');
    const host = t.boxes()[0]?.box.host;
    expect(host).toMatchObject({ kind: 'axis', width: 250, depth: 200 });
    if (host?.kind === 'axis')
      expect(Math.hypot(host.end.x - host.start.x, host.end.y - host.start.y)).toBeCloseTo(2000, 3);
  });

  it(`${P}: klik na hranu kaslíku ho vybere, Tab k němu dojde i od trámu`, () => {
    const t = setup();
    t.s.setTool('beamBox');
    t.click(6000, 4600);
    [...'2000'].forEach(t.key);
    t.key('Enter');
    t.key('Escape');
    t.s.setTool('select');
    const box = t.boxes()[0]!;
    const host = box.box.host;
    if (host.kind !== 'axis') throw new Error('čekal jsem osu');
    const mid = { x: (host.start.x + host.end.x) / 2, y: (host.start.y + host.end.y) / 2 };
    const l = 2000;
    const n = { x: (host.end.y - host.start.y) / l, y: -(host.end.x - host.start.x) / l };
    t.click(mid.x + n.x * 125, mid.y + n.y * 125);
    expect(t.s.selection.of('beamBoxIds')).toEqual([box.box.id]);
    // Karta u kurzoru ukáže míry, ne jen jméno druhu.
    const info = card(elementInfo(t.s.model, box.box.id)!);
    expect(info).toMatchObject({ title: 'Kaslík na trám', note: 'šířka · dno nad podlahou' });
    expect(info.head).toMatch(/^250/);
  });
});
