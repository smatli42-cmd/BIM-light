// Esc zruší výběr (standard ručního kreslení 2.15, pokyn uživatele 2026-12-15: „Chci přidat i ESC pro zrušení
// označení.“): běží-li nástroj, Esc ho nejdřív zruší; ve Výběru zruší celý výběr – v půdorysu, na výkrese,
// v razítku i v okně Editoru 2D. Zvýraznění pod kurzorem zhasne, když myš opustí plochu (2.14).
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { newSymbol } from '../session/editor2d.ts';
import { SheetDrafts } from '../ui/sheet/sheet-drafts.ts';
import { PaperViewport } from '../ui/sheet/sheet-render.ts';
import { BlockInput } from '../ui/sheet/block-input.ts';
import { Editor2DInput } from './editor2d/host.ts';
import { editorKey } from './editor2d/keys.ts';
import { handleKey } from './keyboard.ts';

const T = 'standard-rucni-kresleni 2.15';
const esc = (o: Partial<KeyboardEvent> = {}) =>
  ({ key: 'Escape', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...o }) as KeyboardEvent;
const LINE = { kind: 'line', a: { x: 10, y: 0 }, b: { x: 10, y: 30 } };

function made(s: Session, name: string, p: unknown): string {
  const r = s.run(name, p);
  if (!r.ok) throw new Error(r.error.message);
  return (r.created ?? [])[0] as string;
}

describe(`${T}: Esc zruší výběr na všech plochách`, () => {
  it(`${T}: půdorys – Esc ve Výběru zruší vybranou čáru i stěnu`, () => {
    const s = new Session();
    const d = made(s, 'draft.create', { storeyId: s.storeyId, shape: LINE });
    s.selection.add({ draftIds: [d] });
    expect(handleKey(s, { key: 'Escape', shift: false, ctrl: false, alt: false })).toBe(true);
    expect(s.selection.empty).toBe(true);
  });

  it(`${T}: Editor 2D – první Esc ukončí nástroj, druhý zruší výběr čáry i kóty`, () => {
    const s = new Session();
    const blockId = newSymbol(s) ?? '';
    const d = made(s, 'draft.create', { blockId, shape: LINE });
    const h = new Editor2DInput(s, blockId);
    s.selection.add({ draftIds: [d] });
    h.dims.selected = 'k1';
    s.setTool('draftLine');
    expect(editorKey(h, esc())).toBe(true);
    expect(s.tool.id).toBe('select');
    expect(s.selection.drafts).toEqual([d]);
    expect(editorKey(h, esc())).toBe(true);
    expect(s.selection.empty).toBe(true);
    expect(h.dims.selected).toBeNull();
  });

  it(`${T}: razítko – Esc zruší vybranou kresbu`, () => {
    const s = new Session();
    const titleBlockId = made(s, 'titleBlock.create', { width: 150, height: 30 });
    const d = made(s, 'draft.create', { titleBlockId, shape: LINE });
    const input = new BlockInput(
      s,
      titleBlockId,
      () => null,
      () => undefined,
    );
    s.selection.add({ draftIds: [d] });
    expect(input.key(esc())).toBe(true);
    expect(s.selection.empty).toBe(true);
  });

  it(`${T}: výkres – Esc zruší vybranou kresbu výkresu`, () => {
    const s = new Session(buildSample(findSample('vykresy') as Sample, sequentialIds()));
    const sheet = Object.values(s.model.sheets)[0]!;
    const d = made(s, 'draft.create', { sheetId: sheet.id, shape: LINE });
    const drafts = new SheetDrafts(s, sheet.id, new PaperViewport());
    s.selection.add({ draftIds: [d] });
    expect(drafts.key(esc())).toBe(true);
    expect(s.selection.empty).toBe(true);
  });
});

describe('standard-rucni-kresleni 2.14: zvýraznění zhasne mimo plochu', () => {
  it('standard-rucni-kresleni 2.14: po opuštění plochy nic nesvítí', () => {
    const s = new Session();
    const blockId = newSymbol(s) ?? '';
    made(s, 'draft.create', { blockId, shape: LINE });
    const h = new Editor2DInput(s, blockId);
    h.v.zoomToBox(-5, -5, 55, 35);
    h.move(h.v.toScreen({ x: 10, y: 15 }), false, false);
    expect(h.draft.edit.preview()?.marked.length).toBe(1);
    h.draft.edit.leave();
    expect(h.draft.edit.preview()).toBeNull();
  });
});
