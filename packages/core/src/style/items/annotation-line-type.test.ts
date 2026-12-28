// Fronta 22-1, 26-4, 30-1, 31-3, 32-3: typ čáry anotací jde z funkce grafiky – přepis položky kresby se projeví.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import type { Primitive } from '../../drawing/primitives.ts';
import { vec } from '../../geometry/index.ts';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample } from '../../samples/build.ts';
import { DIMENSION_STYLES_SCENE } from '../../samples/scenes-koty-styly.ts';
import { drawSection } from '../../section/draw.ts';
import { fixture, room } from '../../testing/fixture.ts';
import { drawView } from '../../view/draw-view.ts';

const base = buildSample(DIMENSION_STYLES_SCENE, sequentialIds());
const plan = Object.values(base.views).find((v) => v.name.startsWith('1.NP'))!;
const cut = Object.values(base.sections).find((s) => s.kind === 'section')!;

const dotted = (ps: readonly Primitive[]) =>
  ps.filter((p) => p.kind === 'line' && p.stroke.lineType === 'dotted').length;

describe('fronta 30-1: typ čáry anotací jde přepsat', () => {
  it.each([
    ['section.markLine', plan.id],
    ['section.markEnd', plan.id],
    ['section.markArrow', plan.id],
    ['levelDim.mark', plan.id],
    ['levelDim.mark', cut.id],
    ['levelDim.top', cut.id],
  ])('fronta 30-1, 31-3, 32-3: %s (%s)', (key, id) => {
    const ed = new Editor(base, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const draw = () => (id === cut.id ? drawSection(ed.model, id) : drawView(ed.model, id)).primitives;
    const before = dotted(draw());
    const r = ed.execute('display.setItems', {
      viewId: id,
      items: { [key]: { visible: true, lineType: 'dotted' } },
    });
    expect(r.ok).toBe(true);
    expect(dotted(draw())).toBeGreaterThan(before);
  });

  it('fronta 22-1, 26-4: kroužek značky trámu a odkazová čára razítka místnosti', () => {
    const f = fixture();
    room(f);
    const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    f.run('room.setTagLeader', { roomIds: [roomId], on: true });
    f.run('room.update', { roomId, stampAt: vec(9000, 6000) });
    const [beamId = ''] = f.run('beam.create', {
      storeyId: f.storeyId,
      role: 'purlin',
      start: { x: 0, y: 1500, z: 500 },
      end: { x: 4000, y: 1500, z: 500 },
    });
    const of = (id: string) =>
      drawView(f.model, f.viewId).primitives.filter((p) => p.source.elementId === id);
    const items = {
      'room.tagLeader': { visible: true, lineType: 'dotted' },
      'beam.tag': { visible: true, lineType: 'dotted' },
    };
    expect([dotted(of(roomId)), dotted(of(beamId))]).toEqual([0, 0]);
    f.run('display.setItems', { viewId: f.viewId, items });
    expect(dotted(of(roomId))).toBeGreaterThan(0);
    expect(dotted(of(beamId).filter((p) => p.source.role === 'značka prvku krovu'))).toBeGreaterThan(0);
  });
});
