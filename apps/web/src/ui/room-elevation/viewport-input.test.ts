// Tažení výřezů výkresu obkladu (fronta PR1210-2): legenda a půdorys se táhnou kdekoli, pohled na stěnu jen za
// nadpis / kóty (klik do stěny dál vybírá zónu), jeden tah = jeden příkaz a jeden krok Zpět.
import { buildSample, findSample, roomElevationViewports, sequentialIds } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from './elevation-input.ts';

function setup() {
  const s = new Session(buildSample(findSample('vykres-obkladu')!, sequentialIds()));
  const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
  const v = new Viewport();
  v.resize(1600, 1000);
  v.zoomToBox(-6000, -8000, 14000, 4000, 20);
  return { s, id, v, input: new ElevationInput(s, id, v) };
}
const vp = (s: Session, id: string, kind: string) =>
  roomElevationViewports(s.model, id).find((x) => x.kind === kind)!;

describe('fronta PR1210-2: tažení výřezů myší', () => {
  it('fronta PR1210-2 / 5: tah orientačního půdorysu ho posune jedním příkazem, Ctrl+Z vrátí', () => {
    const { s, id, v, input } = setup();
    const plan = vp(s, id, 'plan');
    const from = v.toScreen({ x: (plan.box.x0 + plan.box.x1) / 2, y: (plan.box.y0 + plan.box.y1) / 2 });
    input.down(from, 0);
    input.move({ x: from.x + 40, y: from.y + 60 }, false);
    input.up();
    const o = s.model.roomElevations[id]?.offsets?.['plan'];
    expect(o?.x).toBeGreaterThan(0);
    expect(o?.y).toBeLessThan(0);
    s.undo();
    expect(s.model.roomElevations[id]?.offsets).toBeUndefined();
  });

  it('fronta PR1210-2 / 5: pohled na stěnu se táhne za nadpis, klik do stěny výřez nechytí', () => {
    const { s, id, v, input } = setup();
    const a = vp(s, id, 'panel');
    const title = v.toScreen({ x: (a.box.x0 + a.box.x1) / 2, y: a.box.y0 + 50 });
    expect(input.viewports.hit(title)?.key).toBe(a.key);
    const inWall = v.toScreen({ x: (a.box.x0 + a.box.x1) / 2, y: 1000 });
    expect(input.viewports.hit(inWall)).toBeNull();
    input.down(title, 0);
    input.move({ x: title.x + 100, y: title.y }, false);
    input.up();
    expect(s.model.roomElevations[id]?.offsets?.[a.key]?.x).toBeGreaterThan(0);
  });

  it('fronta PR1210-2 / 7: Rozmístit znovu automaticky vrátí výchozí polohu (jeden krok)', () => {
    const { s, id } = setup();
    s.run('roomElevation.moveViewport', { roomElevationId: id, key: 'legend', by: { x: 300, y: 0 } });
    s.run('roomElevation.resetLayout', { roomElevationId: id });
    expect(s.model.roomElevations[id]?.offsets).toBeUndefined();
    s.undo();
    expect(s.model.roomElevations[id]?.offsets?.['legend']).toEqual({ x: 300, y: 0 });
  });
});
