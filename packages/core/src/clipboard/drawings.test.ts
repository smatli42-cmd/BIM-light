// Kresba bloků 2D a vlastních razítek mezi projekty a v šabloně (revize 2026-12-24, RD-5).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { Model } from '../model/types.ts';
import { parseTemplate, serializeTemplate } from '../template/file.ts';
import { projectFromTemplate } from '../template/new-project.ts';
import { templateModel } from '../template/strip.ts';
import { pack, project, type Project } from './testing.ts';

const P = 'revize 2026-12-24 / RD-5';
const errors = (m: Model) => checkIntegrity(m, { errorsOnly: true }).map((i) => i.message);
const inBlock = (m: Model, blockId: Id) =>
  Object.values(m.drafts).filter((d) => d.owner.kind === 'block' && d.owner.blockId === blockId);

/** Značka Kotva: vlastní kategorie, dvě čáry a kóta od bodu vložení k rohu; vložená do půdorysu. */
function withSymbol(p: Project, length = 20) {
  const [category] = p.run('symbolCategory.create', { name: 'Kotvení', kind: 'paper' });
  const [blockId] = p.run('block.create', {
    purpose: 'symbol',
    name: 'Kotva',
    units: 'paper',
    category,
  }) as [Id];
  const line = (b: ReturnType<typeof vec>) =>
    p.run('draft.create', { blockId, shape: { kind: 'line', a: vec(0, 0), b } })[0] as Id;
  const first = line(vec(length, 0));
  line(vec(0, 10));
  p.run('block.addDim', {
    blockId,
    orientation: 'horizontal',
    a: { kind: 'base' },
    b: { kind: 'draft', draftId: first, vertex: 1 },
    offset: 4,
  });
  const [symbolId] = p.run('symbol.place', { storeyId: p.storeyId, blockId, at: vec(1000, 1000) }) as [Id];
  return { blockId, symbolId };
}

const paste = (from: Project, to: Project, id: Id) =>
  to.run('clipboard.paste', { package: pack(from, { ids: [id] }), storeyId: to.storeyId })[0] as Id;

describe(`${P}: značka zkopírovaná do jiného projektu`, () => {
  it(`${P}: přinese svou kresbu, kótu i kategorii; Zpět ji zase odebere`, () => {
    const [a, b] = [project(0), project(1)];
    const { symbolId } = withSymbol(a);
    const before = b.model;
    const made = paste(a, b, symbolId);
    const block = b.model.blocks[b.model.symbols[made]?.blockId ?? ''];
    expect(block?.name).toBe('Kotva');
    expect(inBlock(b.model, block?.id ?? '').map((d) => d.shape.kind)).toEqual(['line', 'line']);
    expect(b.model.symbolCategories[block?.category ?? '']?.name).toBe('Kotvení');
    expect(errors(b.model)).toEqual([]);
    b.editor.undo();
    expect(b.model).toBe(before);
  });

  it(`${P}: podruhé se použije stejný blok, jiná kresba stejného názvu přibude jako „Kotva (2)“`, () => {
    const [a, b, c] = [project(0), project(1), project(2)];
    const { symbolId } = withSymbol(a);
    paste(a, b, symbolId);
    const drafts = Object.keys(b.model.drafts).length;
    paste(a, b, symbolId);
    expect(Object.values(b.model.blocks).map((x) => x.name)).toEqual(['Kotva']);
    expect(Object.keys(b.model.drafts)).toHaveLength(drafts);
    const made = paste(c, b, withSymbol(c, 35).symbolId);
    const block = b.model.blocks[b.model.symbols[made]?.blockId ?? ''];
    expect(block?.name).toBe('Kotva (2)');
    expect(inBlock(b.model, block?.id ?? '')[0]?.shape).toMatchObject({ b: { x: 35, y: 0 } });
  });
});

describe(`${P}: šablona z projektu`, () => {
  it(`${P}: vlastní značka a razítko si nechají kresbu, i v novém projektu ze šablony`, () => {
    const p = project(0);
    const { blockId } = withSymbol(p);
    const [titleBlockId] = p.run('titleBlock.create', { name: 'Kancelář' }) as [Id];
    p.run('draft.create', {
      storeyId: p.storeyId,
      shape: { kind: 'line', a: vec(0, 0), b: vec(900, 0) },
    });
    const m = templateModel(p.model);
    expect(errors(m)).toEqual([]);
    expect(inBlock(m, blockId)).toHaveLength(2);
    expect(Object.values(m.drafts)).toHaveLength(3);
    const meta = { id: 'T', name: 'T', description: '', version: 1, savedAt: '2026-12-24T00:00:00.000Z' };
    const back = parseTemplate(serializeTemplate({ ...meta, project: m }));
    if (!back.ok) throw new Error(back.error);
    const fresh = projectFromTemplate(back.template, sequentialIds(3), 'Nový');
    expect(errors(fresh)).toEqual([]);
    expect(inBlock(fresh, blockId)).toHaveLength(2);
    const stamp = Object.values(fresh.drafts).filter(
      (d) => d.owner.kind === 'titleBlock' && d.owner.titleBlockId === titleBlockId,
    );
    expect(stamp).toHaveLength(1);
  });
});
