// Revize 2026-12-24: výkres, razítko, výkres obkladu a Editor 2D – Esc, Backspace a čí jsou klávesy
// (docs/revize/2026-12-24-rozhrani.md, RR-33 až RR-52).
import { buildSample, elevationZones, findSample, sequentialIds, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Editor2DInput } from '../../interaction/editor2d/host.ts';
import { closeEditor2D, newSymbol, openEditor2D } from '../../session/editor2d.ts';
import { defaultDraftLayer, editorLayerView, toggleEditorLayer } from '../../session/editor2d-layers.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from '../room-elevation/elevation-input.ts';
import { keyDown } from '../room-elevation/elevation-keys.ts';
import { selectParts } from '../room-elevation/part-actions.ts';
import { BlockInput } from './block-input.ts';
import { SheetDrafts } from './sheet-drafts.ts';
import { SheetInput } from './sheet-input.ts';
import { PaperViewport } from './sheet-render.ts';
import { noteDrawing, offerPick } from './sheet-ui.ts';

const S = 'standard-rucni-kresleni';
const pt = (x: number, y: number): Vec2 => ({ x, y });
const key = (k: string, o: Record<string, unknown> = {}) =>
  ({
    key: k,
    code: '',
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: null,
    preventDefault() {},
    ...o,
  }) as unknown as KeyboardEvent;

const session = (scene: string) => new Session(buildSample(findSample(scene)!, sequentialIds()));
const make = (s: Session, name: string, p: unknown): string => {
  const r = s.run(name, p);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created[0] ?? '';
};

function sheet() {
  const s = session('vykresy');
  const sh = Object.values(s.model.sheets).find((x) => x.drawings.length > 0)!;
  const v = new PaperViewport();
  v.zoomToBox(-10, -10, 450, 310);
  const input: SheetInput = new SheetInput(
    s,
    sh.id,
    v,
    (id) => noteDrawing(s, sh.id, id),
    () => undefined,
  );
  const drafts = new SheetDrafts(s, sh.id, v, (p) => input.onDrawing(p));
  offerPick(s, sh.id, (id) => input.select(id));
  const first = sh.drawings[0]!.id;
  const rect = input.composed()!.drawings.find((d) => d.drawing.id === first)!.rect;
  const middle = pt(rect.x + rect.w / 2, rect.y + rect.h / 2);
  const text = () =>
    make(s, 'draft.create', {
      sheetId: sh.id,
      shape: { kind: 'text', at: middle, text: 'Poznámka', height: 5, align: 'left' },
    });
  return { s, sh, v, input, drafts, first, middle, text };
}

describe('revize rozhraní 2026-12-24: okno výkresu', () => {
  it(`${S} 2.15: klik na text výkresu odznačí pohled, klávesy pak nejdou jemu (RR-33)`, () => {
    const { s, v, input, drafts, first, middle, text } = sheet();
    const id = text();
    input.select(first);
    expect(drafts.down(v.toScreen(pt(middle.x + 3, middle.y + 2)), 0, false, false)).toBe(true);
    expect(s.selection.drafts).toEqual([id]);
    expect(input.selected).toBeNull();
  });

  it(`${S} 2.15: Esc během tahu pohledu tah zruší, další Esc pohled odznačí (RR-36, RR-39)`, () => {
    const { s, v, input, first, middle } = sheet();
    const before = s.model;
    input.down(v.toScreen(middle), 0);
    input.move(v.toScreen(pt(middle.x + 20, middle.y)), true, false);
    expect(input.key(key('Escape'))).toBe(true);
    input.up();
    expect(s.model).toBe(before);
    expect(input.selected).toBe(first);
    expect(input.key(key('Escape'))).toBe(true);
    expect(input.selected).toBeNull();
  });

  it(`${S} 2.15: Esc během tahu textu tah zruší (RR-36)`, () => {
    const { s, v, drafts, middle, text } = sheet();
    const id = text();
    const before = s.model.drafts[id];
    drafts.down(v.toScreen(pt(middle.x + 3, middle.y + 2)), 0, false, false);
    drafts.move(v.toScreen(pt(middle.x + 30, middle.y + 2)), false, true);
    expect(drafts.key(key('Escape'))).toBe(true);
    drafts.up();
    expect(s.model.drafts[id]).toBe(before);
  });

  it('navrh-vykresove-listy 3.5: dvojklik na text neotevře pohled pod ním (RR-47)', () => {
    const { v, drafts, middle, text } = sheet();
    text();
    drafts.move(v.toScreen(pt(middle.x + 3, middle.y + 2)), false, false);
    expect(drafts.dbl()).toBe(true);
  });
});

describe('revize rozhraní 2026-12-24: razítko a Editor 2D', () => {
  const block = () => {
    const s = new Session();
    const blockId = make(s, 'titleBlock.create', { width: 150, height: 30 });
    const line = make(s, 'draft.create', {
      titleBlockId: blockId,
      shape: { kind: 'line', a: pt(40, 0), b: pt(40, 30) },
    });
    const input = new BlockInput(
      s,
      blockId,
      () => null,
      () => undefined,
    );
    input.v.zoomToBox(-5, -5, 155, 35);
    make(s, 'titleBlock.addDim', {
      titleBlockId: blockId,
      orientation: 'horizontal',
      a: { kind: 'edge', side: 'left' },
      b: { kind: 'draft', draftId: line, vertex: 0 },
      offset: 20,
    });
    const dim = Object.keys(s.model.titleBlocks[blockId]!.dims ?? {})[0]!;
    return { s, blockId, line, input, dim };
  };

  it(`${S} 2.12: Backspace v nástroji Kóta ubere bod, vybraná kresba zůstane (RR-35)`, () => {
    const { s, line, input } = block();
    s.selection.only('draftIds', [line]);
    input.mode = 'dim';
    input.dims.down(pt(40, 0));
    expect(input.dims.picks).toHaveLength(1);
    input.key(key('Backspace'));
    expect(input.dims.picks).toHaveLength(0);
    expect(s.model.drafts[line]).toBeDefined();
  });

  it(`${S} 2.15: kreslicí nástroj ukončí výběr kóty, Delete ji nesmaže (RR-37)`, () => {
    const { s, blockId, input, dim } = block();
    input.dims.selected = dim;
    s.setTool('draftLine');
    input.key(key('Delete'));
    expect(s.model.titleBlocks[blockId]!.dims![dim]).toBeDefined();
  });

  it('navrh-vykresove-listy 3.6: režimy Logo a Pole opustí Esc, tažený obdélník jen zahodí (RR-38)', () => {
    const { input } = block();
    input.mode = 'field';
    expect(input.key(key('Escape'))).toBe(true);
    expect(input.mode).toBe('draft');
    input.mode = 'logo';
    input.down(input.v.toScreen(pt(5, 5)), 0, false, false);
    input.key(key('Escape'));
    expect([input.logo, input.mode]).toEqual([null, 'logo']);
    input.key(key('Escape'));
    expect(input.mode).toBe('draft');
  });

  it(`${S} 2.14: klik na kótu odznačí kresbu a panel se to dozví (RR-44)`, () => {
    const { s, line, input, dim } = block();
    s.selection.only('draftIds', [line]);
    let told = 0;
    s.subscribe(() => told++);
    const at = input.dims.mid(dim)!;
    input.down(input.v.toScreen(at), 0, false, false);
    expect(input.dims.selected).toBe(dim);
    expect(s.selection.empty).toBe(true);
    expect(told).toBeGreaterThan(0);
  });

  it(`${S} 2.12: Backspace ubere bod kóty i v Editoru 2D (RR-35)`, () => {
    const s = new Session();
    const id = newSymbol(s)!;
    make(s, 'draft.create', { blockId: id, shape: { kind: 'line', a: pt(0, 0), b: pt(30, 0) } });
    const h = new Editor2DInput(s, id);
    h.v.zoomToBox(-10, -10, 40, 10);
    h.mode = 'dim';
    h.dims.down(pt(30, 0));
    expect(h.dims.picks).toHaveLength(1);
    expect(h.key(key('Backspace'))).toBe(true);
    expect(h.dims.picks).toHaveLength(0);
  });

  it('navrh-editor-2d-2 ED2b: další symbol se otevře se všemi hladinami (RR-51)', () => {
    const s = new Session();
    const id = newSymbol(s)!;
    toggleEditorLayer(s, 'hidden', defaultDraftLayer(s.model)!);
    closeEditor2D(s, true);
    openEditor2D(s, id);
    expect(editorLayerView(s).hidden.size).toBe(0);
  });
});

describe('revize rozhraní 2026-12-24: výkres obkladu', () => {
  const zones = () => {
    const s = session('pohled-steny-edit');
    const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
    const v = new Viewport();
    const input = new ElevationInput(s, id, v);
    const z = elevationZones(s.model, id).find((x) => x.panel.mark === 'A' && x.index === 1)!;
    return { s, v, input, z, press: (k: string) => keyDown(s, s.active, key(k), input) };
  };

  it(`${S} 2.15: Esc během tahu hranice zóny tah zruší (RR-36)`, () => {
    const { s, v, input, z, press } = zones();
    const before = s.model;
    const edge = v.toScreen({ x: z.x0 + 300, y: z.y1 });
    input.down(edge, 0);
    input.move({ x: edge.x, y: edge.y - 10 }, false);
    input.move({ x: edge.x, y: edge.y - 595 * v.s }, false);
    press('Escape');
    input.up();
    expect(s.model).toBe(before);
  });

  it(`${S} 2.15: Esc ve Výběru zruší vybraný díl, Delete pak jeho dělení nezruší (RR-52)`, () => {
    const { s, z, press } = zones();
    const face = { roomId: z.roomId, wallId: z.wallId!, side: z.side! };
    selectParts(s, face, ['d1']);
    s.elevationEdit.draw = 'divide';
    press('Escape');
    expect(s.selection.face?.region).toBe('d1');
    press('Escape');
    expect(s.selection.empty).toBe(true);
    expect(s.selection.face).toBeNull();
  });
});
