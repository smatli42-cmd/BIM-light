// Scéna „osazeni“ (základ 19 osazení, akceptační list docs/STAV-predmet.md): tři osazení téhož umyvadla, dřez pod
// deskou a varná deska do roviny, bez kolizí se skříňkami.
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { itemCutouts } from '../cutout/follow.ts';
import { seatingClashes } from '../item/seating/index.ts';
import { builtinOf } from '../item/template-for.ts';
import { buildSample, findSample } from './index.ts';

it('základ 19 osazení: scéna osazeni – šest otvorů podle osazení, nic nenaráží do skříňky', () => {
  const m = buildSample(findSample('osazeni')!, sequentialIds());
  const rows = Object.values(m.items).map((it) => {
    const t = m.itemTypes[it.typeId]!;
    const [cut] = itemCutouts(m, it)!.cutouts;
    return [builtinOf(t.source), t.seating?.kind ?? 'top', cut!.shape, Math.round(cut!.width)];
  });
  expect(rows).toEqual([
    ['washbasinTop', 'top', 'circle', 45],
    ['washbasinTop', 'recessed', 'rect', expect.any(Number)],
    ['washbasinTop', 'under', 'rect', expect.any(Number)],
    ['sink', 'under', 'rect', 440],
    ['hob', 'recessed', 'rect', 590],
  ]);
  expect(seatingClashes(m)).toEqual([]);
});
