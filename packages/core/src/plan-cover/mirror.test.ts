// Revize 29. 12. 2026: zakrytí v půdorysu nesmí záviset na tom, jak je sestava natočená nebo zrcadlená.
import { describe, expect, it } from 'vitest';
import { projectOf } from '../clipboard/testing.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { coverRows } from './report.ts';

const rows = (p: ReturnType<typeof projectOf>) =>
  Object.values(p.model.views).map((v) => coverRows(p.model, v).map((r) => [r.id, r.state, r.percent]));

const ROTATE = (angleDeg: number) => ({ rotate: { center: { x: 0, y: 0 }, angleDeg } });

describe.each(['editor-sestavy', 'calouneny-panel', 'predmet'])('ukázka %s', (key) => {
  it.each([
    ['zrcadlení', { mirror: { a: { x: 3000, y: 0 }, b: { x: 3000, y: 1000 } } }],
    ['otočení o 90°', ROTATE(90)],
    ['otočení o 180°', ROTATE(180)],
    ['otočení o 37°', ROTATE(37)],
  ] as const)('STAV-zakryvani-pudorys 1: %s zakrytí nábytku nezmění', (_name, transform) => {
    const ids = sequentialIds();
    const p = projectOf(buildSample(findSample(key)!, ids), ids);
    const was = rows(p);
    expect(was.flat().some((r) => Number(r[2]) > 0)).toBe(true);
    p.run('selection.transform', {
      cabinetIds: Object.keys(p.model.cabinets),
      itemIds: Object.keys(p.model.items),
      worktopIds: Object.keys(p.model.worktops),
      ...transform,
    });
    expect(rows(p)).toEqual(was);
  });
});
