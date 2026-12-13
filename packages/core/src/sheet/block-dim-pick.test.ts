// V3b – kóty v razítku se chytí všude (připomínka uživatele 2026-12-13 „kóty jdou dát jenom někam“): konec
// a roh, čára kdekoli po délce, text, okraj razítka i roh razítka (oba okraje). Ukázková data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import { blockDimFromPicks, blockDimPick, type BlockDimPick } from './block-dim-pick.ts';
import { blockDimValue } from './block-dims.ts';

const T = 'připomínka uživatele 2026-12-13 / V3b kóty';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created ?? [];
  };
  const [blockId] = run('titleBlock.create', { name: 'Razítko V3b', width: 120, height: 30 }) as [string];
  const own = { titleBlockId: blockId };
  const [lineId] = run('draft.create', {
    ...own,
    shape: { kind: 'line', a: { x: 40, y: 0 }, b: { x: 40, y: 30 } },
  }) as [string];
  const [rectId] = run('draft.create', {
    ...own,
    shape: {
      kind: 'polyline',
      path: {
        points: [
          { x: 60, y: 5 },
          { x: 90, y: 5 },
          { x: 90, y: 20 },
          { x: 60, y: 20 },
        ],
        bulges: [0, 0, 0, 0],
        closed: true,
      },
    },
  }) as [string];
  const [textId] = run('draft.create', {
    ...own,
    shape: { kind: 'text', at: { x: 5, y: 15 }, text: 'Zakázka', height: 2.5, align: 'left' },
  }) as [string];
  const pick = (x: number, y: number) => blockDimPick(h.editor.model, blockId, { x, y }, 1) as BlockDimPick;
  return { ...h, run, blockId, lineId, rectId, textId, pick };
}

describe('V3b – kóty v razítku se chytí všude', () => {
  it(`${T}: čára uprostřed délky, hrana obdélníku, roh obdélníku, text a okraj razítka`, () => {
    const s = setup();
    expect(s.pick(40.3, 17).refs[0]).toEqual({ kind: 'draft', draftId: s.lineId, vertex: 1 });
    expect(s.pick(75, 5.2).refs[0]).toMatchObject({ draftId: s.rectId });
    expect(s.pick(90.2, 19.9).refs[0]).toEqual({ kind: 'draft', draftId: s.rectId, vertex: 2 });
    expect(s.pick(9, 15.3).refs[0]).toEqual({ kind: 'draft', draftId: s.textId, vertex: 0 });
    // Okraj razítka: obrys nového razítka je 2D kresba – chytí se jeho hrana / roh, jinak okraj sám.
    expect(s.pick(119.6, 12).at.x).toBeCloseTo(120);
    expect(s.pick(0.2, 29.8).at).toEqual({ x: 0, y: 30 });
    const outline = Object.values(s.editor.model.drafts).find(
      (d) =>
        d.owner.kind === 'titleBlock' &&
        d.owner.titleBlockId === s.blockId &&
        d.shape.kind === 'polyline' &&
        d.id !== s.rectId,
    );
    // Obrys je zamčený (zámek kresby razítka) – nejdřív odemknout, pak smazat.
    if (outline) s.run('draft.update', { draftIds: [outline.id], locked: false });
    if (outline) s.run('draft.delete', { draftIds: [outline.id] });
    expect(s.pick(119.6, 12).refs).toEqual([{ kind: 'edge', side: 'right' }]);
    expect(s.pick(0.2, 29.8).refs).toEqual([
      { kind: 'edge', side: 'left' },
      { kind: 'edge', side: 'top' },
    ]);
    expect(blockDimPick(s.editor.model, s.blockId, { x: 50, y: 25 }, 1)).toBeNull();
  });

  it(`${T}: roh razítka a hrana obdélníku, kurzor vpravo vedle nich = svislá kóta; vložená kóta ukazuje 10 mm (výška 30 − 20)`, () => {
    const s = setup();
    const d = blockDimFromPicks(s.pick(0.1, 29.9), s.pick(75, 20.1), { x: 100, y: 25 });
    expect(d).toMatchObject({ orientation: 'vertical', offset: 100 });
    const [id] = s.run('titleBlock.addDim', { titleBlockId: s.blockId, ...d }) as [string];
    const b = s.editor.model.titleBlocks[s.blockId];
    const dim = b?.dims?.[id];
    expect(b && dim && blockDimValue(s.editor.model, b, dim)).toBeCloseTo(10);
  });

  it(`${T}: text a čára dají vodorovnou kótu od vložného bodu textu (35 mm)`, () => {
    const s = setup();
    const d = blockDimFromPicks(s.pick(8, 15), s.pick(40, 10), { x: 20, y: -4 });
    expect(d).toMatchObject({ orientation: 'horizontal', offset: -4 });
    const [id] = s.run('titleBlock.addDim', { titleBlockId: s.blockId, ...d }) as [string];
    const b = s.editor.model.titleBlocks[s.blockId];
    const dim = b?.dims?.[id];
    expect(b && dim && blockDimValue(s.editor.model, b, dim)).toBeCloseTo(35);
  });

  it(`${T}: čára vedle vložného bodu textu má přednost (v ukázce text {Stavba} 1,5 mm od svislé čáry)`, () => {
    const s = setup();
    const [near] = s.run('draft.create', {
      titleBlockId: s.blockId,
      shape: { kind: 'text', at: { x: 41.5, y: 12.6 }, text: 'Stavba', height: 2.5, align: 'left' },
    }) as [string];
    const p = blockDimPick(s.editor.model, s.blockId, { x: 40, y: 15 }, 4.4) as BlockDimPick;
    expect(p.refs[0]).toMatchObject({ draftId: s.lineId });
    expect(blockDimPick(s.editor.model, s.blockId, { x: 44, y: 12.6 }, 4.4)?.refs[0]).toMatchObject({
      draftId: near,
    });
  });
});
