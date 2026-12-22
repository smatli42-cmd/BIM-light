// Fronta N1-3: okno „Co se změní“ popíše sokl a nožky jejich jménem, ne jako čela nebo přihrádky.
import { describe, expect, it } from 'vitest';
import { project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { atypDiff, copyAsEntry } from './diff.ts';
import { entryPieces } from './summary.ts';

const M = 'maketa-moje-atypy 8 / fronta N1-3';

describe(M, () => {
  it(`${M}: změna soklu je „jiný sokl“`, () => {
    const p = project(0);
    const [id] = p.run('cabinet.create', {
      storeyId: p.storeyId,
      point: { x: 0, y: 0 },
      width: 600,
      height: 870,
      depth: 600,
    }) as Id[];
    const c = p.model.cabinets[id!]!;
    const linked = { ...c, library: { itemId: 'x', name: 'Skříňka', version: 1, hash: '' } };
    const model = { ...p.model, cabinets: { ...p.model.cabinets, [c.id]: linked } } as Model;
    const entry = JSON.parse(JSON.stringify({ ...copyAsEntry(model, c.id), version: 2 })) as ReturnType<
      typeof copyAsEntry
    >;
    const piece = entryPieces(entry)[0]! as { corpus: { plinth: number } };
    piece.corpus.plinth += 50;
    expect(atypDiff(model, c.id, entry).changes.map((x) => x.text)).toEqual([`${c.name}: jiný sokl`]);
  });
});
