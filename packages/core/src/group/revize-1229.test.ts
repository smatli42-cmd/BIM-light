// Revize 29. 12. 2026: skupina s kusem kuchyňské linky a hromadné mazání přes propojené instance.
import { describe, expect, it } from 'vitest';
import { errors, projectOf } from '../clipboard/testing.ts';
import { sequentialIds } from '../ids/index.ts';
import { faceOf } from '../item/mount-types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';

describe('základ 4 / kus linky v propojené skupině', () => {
  it('základ 4: pracovní deska a věc na ní drží i po přenosu z druhé instance', () => {
    const f = fixture();
    const box = (x: number) =>
      f.run('cabinet.create', {
        ...{ storeyId: f.storeyId, point: { x, y: 0 } },
        ...{ width: 600, height: 870, depth: 600, plinth: 100 },
      })[0]!;
    const [a, b] = [box(0), box(600)];
    const top = f.run('worktop.create', { cabinetIds: [a, b] })[0]!;
    const sink = f.run('item.place', {
      template: 'sink',
      mount: { kind: 'face', side: 'top', host: { worktop: top, cabinet: b }, u: 300, v: 280 },
    })[0]!;
    const wall = f.line({ x: 0, y: 2000 }, { x: 3000, y: 2000 });
    const groupId = f.run('group.create', { memberIds: [b, wall] })[0]!;
    f.run('group.copy', { groupId, vector: { x: 0, y: 8000 } });
    const twin = Object.values(f.model.cabinets).find((c) => c.id !== a && c.id !== b)!;
    const was = f.model.items[sink]!.point.x;
    f.run('selection.move', { cabinetIds: [twin.id], vector: { x: 50, y: 0 } });
    expect(errors(f.model)).toEqual([]);
    const ids = f.model.worktops[top]!.cabinetIds;
    expect(ids).toHaveLength(2);
    expect(ids.every((id) => f.model.cabinets[id])).toBe(true);
    const host = faceOf(f.model.items[sink]!)!.host;
    expect(host).toEqual({ worktop: top, cabinet: ids[1] });
    expect(f.model.items[sink]!.point.x - was).toBeCloseTo(50, 3);
  });
});

describe('fronta 08-4 / hromadné mazání přes propojené skupiny', () => {
  it('fronta 08-4: Vybrat vše a smazat trámy projde, i když na sebe odkazují přes hranici skupin', () => {
    const ids = sequentialIds();
    const p = projectOf(buildSample(findSample('skupiny')!, ids), ids);
    const beams = () => Object.values(p.model.elements).filter((e) => e.category === 'beam');
    const before = beams().length;
    expect(before).toBeGreaterThan(20);
    p.run('selection.delete', { beamIds: beams().map((e) => e.id) });
    expect(beams()).toHaveLength(0);
    expect(errors(p.model)).toEqual([]);
    p.editor.undo();
    expect(beams()).toHaveLength(before);
  });
});
