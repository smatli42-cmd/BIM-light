// Editor razítka V3b – opravy z kontroly rozdílu (připomínka uživatele 2026-12-13, kóty a vodítka v razítku):
// vodítka zarovnání nezůstávají na plátně, bod kresby u staré kóty jde vybrat nástrojem Kóta a značka
// přichycení ukazuje bod, na který se kóta doopravdy naváže. Ukázková data jsou vymyšlená.
import {
  blockRefPoint,
  buildSample,
  findSample,
  sequentialIds,
  type Sample,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { BlockInput } from './block-input.ts';

const T = 'připomínka uživatele 2026-12-13 / V3b, kontrola rozdílu';

function setup() {
  const s = new Session(buildSample(findSample('schodiste-ai-hala') as Sample, sequentialIds()));
  const run = (name: string, p: unknown) => {
    const r = s.run(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return (r.created ?? []) as string[];
  };
  const [blockId] = run('titleBlock.create', { width: 150, height: 30 }) as [string];
  const [line] = run('draft.create', {
    titleBlockId: blockId,
    shape: { kind: 'line', a: { x: 40, y: 0 }, b: { x: 40, y: 30 } },
  }) as [string];
  const input = new BlockInput(
    s,
    blockId,
    () => null,
    () => undefined,
  );
  input.v.zoomToBox(-5, -5, 155, 35);
  const scr = (p: Vec2) => input.v.toScreen(p);
  return { s, run, blockId, line, input, scr };
}

describe('editor razítka V3b – opravy z kontroly rozdílu', () => {
  it(`${T}: vodítko textu zmizí po kliknutí i po přepnutí na Výběr`, () => {
    const { s, run, blockId, input, scr } = setup();
    run('draft.create', {
      titleBlockId: blockId,
      shape: { kind: 'text', at: { x: 20, y: 10 }, text: 'Zakázka', height: 2.5, align: 'left' },
    });
    s.setTool('draftText');
    input.move(scr({ x: 20.5, y: 20 }), false, false);
    expect(input.draft.visibleGuides().length).toBeGreaterThan(0);
    input.down(scr({ x: 20.5, y: 20 }), 0, false, false);
    input.up();
    expect(input.draft.visibleGuides()).toEqual([]);
    input.move(scr({ x: 20.5, y: 22 }), false, false);
    expect(input.draft.visibleGuides().length).toBeGreaterThan(0);
    s.setTool('select');
    expect(input.draft.visibleGuides()).toEqual([]);
  });

  it(`${T}: konec čáry 2 mm od staré kótovací čáry jde v nástroji Kóta vybrat jako bod`, () => {
    const { run, blockId, line, input } = setup();
    run('titleBlock.addDim', {
      titleBlockId: blockId,
      orientation: 'horizontal',
      a: { kind: 'edge', side: 'left' },
      b: { kind: 'draft', draftId: line, vertex: 0 },
      offset: 20,
    });
    run('draft.create', {
      titleBlockId: blockId,
      shape: { kind: 'line', a: { x: 20, y: 22 }, b: { x: 20, y: 28 } },
    });
    input.mode = 'dim';
    input.dims.down({ x: 20, y: 22 });
    expect(input.dims.selected).toBeNull();
    expect(input.dims.picks).toHaveLength(1);
    expect(input.dims.picks[0]?.at).toEqual({ x: 20, y: 22 });
  });

  it('zpetna-vazba 2026-12-31: od prvního bodu jde živá kóta ke kurzoru, nad druhým bodem ukáže budoucí míru', () => {
    const { s, blockId, input, scr } = setup();
    input.mode = 'dim';
    const wide = () => {
      const [a, b] = input.dims.live()?.points ?? [];
      return a && b ? Math.round(Math.abs(b.x - a.x)) : null;
    };
    input.move(scr({ x: 40, y: 0 }), false, false);
    expect(wide()).toBeNull();
    input.dims.down({ x: 40, y: 0 });
    input.move(scr({ x: 65, y: 14 }), false, false);
    expect(wide()).toBe(25);
    input.move(scr({ x: 0.5, y: 14 }), false, false);
    expect(wide()).toBe(40);
    expect(s.model.titleBlocks[blockId]?.dims ?? {}).toEqual({});
  });

  it(`${T}: značka nad čarou ukazuje její bližší konec – tam se kóta naváže`, () => {
    const { s, blockId, input, scr } = setup();
    input.mode = 'dim';
    input.move(scr({ x: 40, y: 8 }), false, false);
    const mark = input.dims.hoverMark();
    const ref = input.dims.hover?.refs[0];
    const b = s.model.titleBlocks[blockId];
    expect(ref && b && blockRefPoint(s.model, b, ref)).toEqual({ x: 40, y: 0 });
    expect(mark?.point).toEqual({ x: 40, y: 0 });
  });

  it(`${T}: kóta chytí text pod kurzorem, i když je poblíž pomocná čára od jiného bodu`, () => {
    const { run, blockId, input } = setup();
    run('draft.create', {
      titleBlockId: blockId,
      shape: { kind: 'text', at: { x: 100, y: 10 }, text: 'Zakázka', height: 2.5, align: 'left' },
    });
    run('draft.create', {
      titleBlockId: blockId,
      shape: { kind: 'line', a: { x: 60, y: 12.5 }, b: { x: 70, y: 12.5 } },
    });
    input.mode = 'dim';
    input.dims.down({ x: 105, y: 11 });
    const ref = input.dims.picks[0]?.refs[0];
    expect(ref?.kind).toBe('draft');
    expect(ref && ref.kind === 'draft' && input.s.model.drafts[ref.draftId]?.shape.kind).toBe('text');
  });

  it(`${T}: přichycení na papíře – roh razítka s popiskem, tah konce čáry drží směr od druhého konce`, () => {
    const { s, line, input, scr } = setup();
    s.setTool('draftLine');
    input.move(scr({ x: 149.6, y: 29.7 }), false, false);
    expect(input.draft.tool?.cur).toEqual({ x: 150, y: 30 });
    s.setTool('select');
    expect(input.draft.visibleGuides()).toEqual([]);
    s.selection.only('draftIds', [line]);
    input.down(scr({ x: 40, y: 30 }), 0, false, false);
    // Kurzor do 4 bodů obrazovky od svislé (standard 2.2): směr drží.
    const px = scr({ x: 1, y: 0 }).x - scr({ x: 0, y: 0 }).x;
    input.move(scr({ x: 40 + 3 / px, y: 24.3 }), false, false);
    input.up();
    const sh = s.model.drafts[line]?.shape;
    expect(sh?.kind === 'line' && sh.b.x).toBeCloseTo(40, 9);
  });
});
