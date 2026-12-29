// Výběr a tah kresby na papíře (připomínka uživatele 2026-12-13, standard ručního kreslení 2.7 a výběr): zámek
// klávesou Shift+Z, tah za tělo textu / čáry posune celý prvek (přichycení od vložného bodu), výběr oknem zleva
// celé prvky, zprava i protnuté, Shift přidá, Ctrl odebere. Editor razítka i výkres jedou přes PaperDraft.
import { buildSample, findSample, sequentialIds, type Sample, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { BlockInput } from './block-input.ts';

const T = 'připomínka uživatele 2026-12-13 / standard ručního kreslení, papír';

function setup() {
  const s = new Session(buildSample(findSample('schodiste-ai-hala') as Sample, sequentialIds()));
  const run = (name: string, p: unknown) => {
    const r = s.run(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return (r.created ?? []) as string[];
  };
  const [blockId] = run('titleBlock.create', { width: 150, height: 30 }) as [string];
  const own = { titleBlockId: blockId };
  const [line] = run('draft.create', {
    ...own,
    shape: { kind: 'line', a: { x: 40, y: 0 }, b: { x: 40, y: 30 } },
  });
  const [text] = run('draft.create', {
    ...own,
    shape: { kind: 'text', at: { x: 60, y: 10 }, text: 'Zakázka', height: 2.5, align: 'left' },
  });
  const input = new BlockInput(
    s,
    blockId,
    () => null,
    () => undefined,
  );
  input.v.zoomToBox(-5, -5, 155, 35);
  const scr = (p: Vec2) => input.v.toScreen(p);
  // shift / ctrl = klávesa při stisku (výběr), hold = Shift držený při tahu (jen 0 / 90°).
  const drag = (a: Vec2, b: Vec2, o: { shift?: boolean; ctrl?: boolean; hold?: boolean } = {}) => {
    input.down(scr(a), 0, !!o.shift, false, !!o.ctrl);
    input.move(scr({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), !!o.hold, false);
    input.move(scr(b), !!o.hold, false);
    input.up();
  };
  const key = (k: string, shift = false) =>
    input.key({ key: k, shiftKey: shift, ctrlKey: false, metaKey: false, altKey: false } as KeyboardEvent);
  const shape = (id: string) => s.model.drafts[id]?.shape;
  return { s, run, blockId, line: line as string, text: text as string, input, drag, key, shape };
}

describe('výběr a tah kresby na papíře', () => {
  it(`${T}: Shift+Z zamkne vybranou kresbu, znovu odemkne; zamčenou tah neposune`, () => {
    const { s, line, key, drag, shape } = setup();
    s.selection.only('draftIds', [line]);
    expect(key('Z', true)).toBe(true);
    expect(s.model.drafts[line]?.locked).toBe(true);
    drag({ x: 40, y: 15 }, { x: 50, y: 15 });
    expect(shape(line)).toMatchObject({ a: { x: 40, y: 0 } });
    s.selection.only('draftIds', [line]);
    key('Z', true);
    expect(s.model.drafts[line]?.locked).toBe(false);
  });

  it(`${T}: tah za tělo textu ho posune; přichytí se vložným bodem (ne kurzorem) k hraně razítka`, () => {
    const { text, drag, shape } = setup();
    // Chycen uprostřed slova (8 mm vpravo od vložného bodu); vložný bod dojede těsně k levé hraně x = 0.
    drag({ x: 68, y: 10 }, { x: 8.3, y: 20.2 });
    const sh = shape(text);
    expect(sh?.kind === 'text' && sh.at.x).toBeCloseTo(0, 9);
  });

  it(`${T}: tah za čáru posune celou čáru; Shift držený při tahu = jen vodorovně / svisle`, () => {
    const { line, drag, shape } = setup();
    drag({ x: 40, y: 15 }, { x: 55, y: 16.3 }, { hold: true });
    const sh = shape(line);
    if (sh?.kind !== 'line') throw new Error('čára chybí');
    expect([sh.a.x, sh.a.y, sh.b.x, sh.b.y].map((n) => Math.round(n * 1e6) / 1e6)).toEqual([55, 0, 55, 30]);
  });

  it(`${T}: okno zleva doprava vybere jen celé prvky, zprava doleva i protnuté`, () => {
    const { s, line, text, drag } = setup();
    drag({ x: 35, y: 5 }, { x: 100, y: 25 });
    expect(s.selection.drafts).toEqual([text]);
    drag({ x: 100, y: 25 }, { x: 35, y: 5 });
    expect([...s.selection.drafts].sort()).toEqual([line, text].sort());
  });

  it(`${T}: Shift přidá do výběru, Ctrl odebere`, () => {
    const { s, line, text, drag } = setup();
    s.selection.only('draftIds', [line]);
    drag({ x: 55, y: 5 }, { x: 100, y: 25 }, { shift: true });
    expect([...s.selection.drafts].sort()).toEqual([line, text].sort());
    drag({ x: 55, y: 5 }, { x: 100, y: 25 }, { ctrl: true });
    expect(s.selection.drafts).toEqual([line]);
  });

  it(`${T}: tah za obrys razítka posune celé razítko od rohu rámečku (offset), kresba uvnitř stojí v razítku`, () => {
    const { s, blockId, line, drag, shape } = setup();
    // Obrys: zamčená uzavřená čára 150 × 30 z titleBlock.create; chycen na horní hraně.
    drag({ x: 100, y: 30 }, { x: 90, y: 30.3 });
    expect(s.model.titleBlocks[blockId]?.offset).toEqual({ x: -10, y: 0 });
    expect(shape(line)).toMatchObject({ a: { x: 40, y: 0 } });
  });
});

it('standard-rucni-kresleni 2.12: Backspace uprostřed nástroje na papíře nesmaže vybranou kresbu', () => {
  const { s, line, key } = setup();
  s.selection.only('draftIds', [line]);
  s.setTool('draftRotate');
  key('Backspace');
  s.setTool('draftLine');
  key('Backspace');
  expect(s.model.drafts[line]).toBeDefined();
  s.setTool('select');
  key('Backspace');
  expect(s.model.drafts[line]).toBeUndefined();
});
