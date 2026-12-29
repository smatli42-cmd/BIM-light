// Podhled po otočení domu a po kopii na jiné podlaží: výměry i tvary úrovní jsou stejné (kontrola výstupů 29. 12. 2026).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { ceilingQuantities } from './quantities.ts';
import { solvedCeiling } from './solve.ts';

const T = 'základy 4 / podhled a shodnost';
const SAMPLES = [
  'podhledy-urovne',
  'podhledy-hrany',
  'podhledy-zarizeni',
  'podhledy-strop',
  'podhledy-kazety',
];

function start(key: string) {
  const sample = findSample(key);
  if (!sample) throw new Error(key);
  const editor = new Editor(buildSample(sample, sequentialIds()), {
    registry: createCoreRegistry(),
    newId: sequentialIds(100000),
  });
  const run = (name: string, p: Record<string, unknown>) => {
    const r = editor.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return r;
  };
  return { editor, run };
}

const house = (m: Model) => ({
  wallIds: Object.values(m.elements)
    .filter((e) => e.category === 'wall')
    .map((e) => e.id),
  itemIds: Object.keys(m.items),
  ceilingIds: Object.keys(m.ceilings),
  roomIds: Object.keys(m.rooms),
});
const rows = (m: Model, ids: readonly string[]) =>
  ceilingQuantities(
    m,
    ids.flatMap((id) => solvedCeiling(m, id) ?? []),
  )
    // Výška nad ±0,000 je na jiném podlaží jiná a zařízení se s podhledem nekopíruje.
    .filter((q) => q.kind !== 'fixture' && q.kind !== 'pieces')
    .map(({ level: _level, ...q }) => ({
      ...q,
      ...{ area: r(q.area, 1e6), length: r(q.length, 1e3) },
    }));
/** Na setiny metru, jak je ukazuje výkaz; posun o 0,1 mm drží zaokrouhlení půlek. */
const r = (v: number | undefined, unit: number) => v && Math.round((v / unit) * 100 + 0.01) / 100;

describe(T, () => {
  it.each(SAMPLES)(`${T}: výměry %s se otočením domu o obecný úhel nezmění`, (key) => {
    const { editor, run } = start(key);
    const ids = Object.keys(editor.model.ceilings);
    const was = rows(editor.model, ids);
    run('selection.transform', {
      ...house(editor.model),
      rotate: { center: { x: 1000, y: 2000 }, angleDeg: 23.7 },
    });
    expect(rows(editor.model, ids)).toEqual(was);
  });

  it.each(SAMPLES)(`${T}: kopie %s s místností na jiné podlaží má úrovně i výměry originálu`, (key) => {
    const { editor, run } = start(key);
    const ids = Object.keys(editor.model.ceilings);
    const was = rows(editor.model, ids);
    run('storey.create', { name: 'Nahoře', elevation: 30000, height: 2800 });
    const storeyId = Object.values(editor.model.storeys).find((s) => s.elevation === 30000)?.id;
    run('selection.copy', { ...house(editor.model), vector: { x: 0, y: 0 }, storeyId });
    const copies = Object.values(editor.model.ceilings).filter(
      (c) => c.storeyId === storeyId || !ids.includes(c.id),
    );
    expect(copies.map((c) => c.levels?.map((l) => l.shape))).toEqual(
      ids.map((id) => editor.model.ceilings[id]?.levels?.map((l) => l.shape)),
    );
    expect(
      rows(
        editor.model,
        copies.map((c) => c.id),
      ),
    ).toEqual(was);
  });

  it.each(SAMPLES)(`${T}: duplikace podlaží nechá podhledům %s tvary úrovní`, (key) => {
    const { editor, run } = start(key);
    const ids = Object.keys(editor.model.ceilings);
    const first = editor.model.ceilings[ids[0] ?? ''];
    run('storey.duplicate', { storeyId: first?.storeyId });
    const copies = Object.values(editor.model.ceilings).filter((c) => !ids.includes(c.id));
    expect(copies.map((c) => c.levels?.map((l) => l.shape))).toEqual(
      ids.map((id) => editor.model.ceilings[id]?.levels?.map((l) => l.shape)),
    );
  });
});
