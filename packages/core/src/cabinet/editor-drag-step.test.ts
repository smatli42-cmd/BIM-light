// Krok tahu v editoru skříně pro společnou službu (standard-rucni-kresleni RK2): příkaz, popisek a vodítko.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { editorDragAt } from './editor-drag.ts';
import { editorDragStep } from './editor-drag-step.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';
import { viewMap } from './user-dims.ts';

const P = 'standard-rucni-kresleni RK2 (editor skříně)';

describe(`${P}: krok tahu`, () => {
  it(`${P}: příčka u poloviny – popisek „polovina“, vodítko přes skříň, příkaz setSpaceSize; Alt bez popisku`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(0, 0),
      width: 1000,
      height: 2000,
      depth: 600,
    });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    const c = f.model.cabinets[id!] as Cabinet;
    const bar = laidSpaces(c).bars[0]!;
    const mid = (bar.rect.x0 + bar.rect.x1) / 2;
    const map = viewMap(f.model, c, 'front');
    const w0 = map.to(vec(mid, 1000));
    const t = editorDragAt(f.model, c, w0, 3)!;
    const s = editorDragStep(f.model, c, t, w0, map.to(vec(mid + 4, 1000)), false, 5);
    expect(s.label).toBe('polovina');
    expect(s.command).toEqual({
      name: 'cabinet.setSpaceSize',
      params: { cabinetId: id, path: [0], size: (1000 - 54) / 2 },
    });
    expect(s.guides).toHaveLength(1);
    const free = editorDragStep(f.model, c, t, w0, map.to(vec(mid + 4, 1000)), true, 5);
    expect(free.label).toBeNull();
    expect(free.command?.params['size']).toBe((1000 - 54) / 2 + 4);
  });
});
