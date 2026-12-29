// Revize 29. 12. 2026: zakrytí v půdorysu nesmí záviset na tom, jak je sestava natočená nebo zrcadlená.
import { expect, it } from 'vitest';
import { projectOf } from '../clipboard/testing.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { coverRows } from './report.ts';

const rows = (p: ReturnType<typeof projectOf>) =>
  Object.values(p.model.views).map((v) => coverRows(p.model, v).map((r) => [r.id, r.state, r.percent]));

for (const [name, transform] of [
  ['zrcadlení', { mirror: { a: { x: 3000, y: 0 }, b: { x: 3000, y: 1000 } } }],
  ['otočení o 90°', { rotate: { center: { x: 0, y: 0 }, angleDeg: 90 } }],
] as const)
  it(`STAV-zakryvani-pudorys 1: ${name} zakrytí nábytku nezmění`, () => {
    const ids = sequentialIds();
    const p = projectOf(buildSample(findSample('editor-sestavy')!, ids), ids);
    const was = rows(p);
    expect(was.flat().some((r) => Number(r[2]) > 0)).toBe(true);
    const cabinetIds = Object.keys(p.model.cabinets);
    const itemIds = Object.keys(p.model.items);
    p.run('selection.transform', {
      cabinetIds,
      itemIds,
      worktopIds: Object.keys(p.model.worktops),
      ...transform,
    });
    expect(rows(p)).toEqual(was);
  });
