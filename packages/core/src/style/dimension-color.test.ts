// Kótovací styl (STAV-interier 4, pokyn uživatele 2026-12-12 „vlastni kotovaci styl vcetne barvy kot“):
// barva a typ čáry kót ve stylu platí pro ruční kóty v půdorysu i řezu a pro automatické kóty skříní.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { dimensionFormPatches } from '../dimension/form.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView } from '../cabinet/editor-view.ts';

const RED = '#d01010';
const colorOf = (p: Primitive) => (p.kind === 'line' ? p.stroke.color : p.kind === 'text' ? p.color : null);

function scene() {
  const f = fixture();
  const [cid] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    width: 1000,
    height: 2000,
    depth: 600,
    shelves: 2,
    doors: 2,
  });
  const [sid] = f.run('section.create', { start: vec(-500, -300), end: vec(1500, -300), depth: 2000 });
  f.run('cabinet.setViewChains', { sectionId: sid, chains: true });
  return { f, cid: cid as string, sid: sid as string };
}

describe('STAV-interier 4 – kótovací styl', () => {
  it('STAV-interier 4: barva a typ čáry kót stylu řezu platí pro automatické kóty skříní (čára i číslo)', () => {
    const { f, cid, sid } = scene();
    const styleId = f.model.sections[sid]!.styleId;
    f.run('display.setItems', { styleId, items: dimensionFormPatches({ color: RED, lineType: 'dashed' }) });
    const ps = drawSection(f.model, sid).primitives.filter((p) =>
      String(p.source.dimensionId ?? '').startsWith(`cabinet:${cid}/`),
    );
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) expect(colorOf(p)).toBe(RED);
    const line = ps.find((p) => p.source.role === 'kótovací čára');
    expect(line?.kind === 'line' && line.stroke.lineType).toBe('dashed');
    const tick = ps.find((p) => p.source.role === 'značka kóty');
    expect(tick?.kind === 'line' && tick.stroke.lineType).toBe('solid');
  });

  it('STAV-interier 4: barva kót stylu platí i pro ruční kótu v půdorysu', async () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(4000, 0));
    const { drawView } = await import('../view/draw-view.ts');
    const viewId = f.viewId;
    const styleId = f.model.views[viewId]!.styleId;
    f.run('dimension.create', {
      viewId,
      kind: 'linear',
      refs: [
        { wallId: w, face: 'start' },
        { wallId: w, face: 'end' },
      ],
    });
    f.run('display.setItems', { styleId, items: dimensionFormPatches({ color: RED }) });
    const ps = drawView(f.model, viewId).primitives.filter((p) => p.source.dimensionId);
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) expect(colorOf(p)).toBe(RED);
  });

  it('STAV-interier 4: kóty v editoru skříně mají barvu kót stylu', () => {
    const { f, cid } = scene();
    for (const styleId of Object.keys(f.model.display.styles))
      f.run('display.setItems', { styleId, items: dimensionFormPatches({ color: RED }) });
    const ps = drawCabinetEditorView(f.model, cid, 'section').primitives.filter((p) =>
      String(p.source.dimensionId ?? '').startsWith(`cabinet:${cid}/`),
    );
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) expect(colorOf(p)).toBe(RED);
  });

  it('STAV-interier 4: neznámý typ čáry příkaz odmítne', () => {
    const f = fixture();
    const styleId = Object.keys(f.model.display.styles)[0]!;
    expect(() =>
      f.run('display.setItems', { styleId, items: dimensionFormPatches({ lineType: 'vlnovka' as never }) }),
    ).toThrow();
  });
  it('STAV-interier 4 (kontrola rozdílu): barva výškových kót stylu platí i pro kótu k hraně dílce v řezu', () => {
    const { f, cid, sid } = scene();
    const board = f.model.cabinets![cid]!.boards[0]!;
    f.run('levelDim.create', {
      sectionId: sid,
      ref: { kind: 'board', cabinetId: cid, boardId: board.id, edge: 'top' },
      at: 1200,
    });
    const mark = { color: RED };
    f.run('display.setItems', {
      styleId: f.model.sections[sid]!.styleId,
      items: { 'levelDim.mark': mark, 'levelDim.text': mark },
    });
    const lid = Object.keys(f.model.levelDims)[0];
    const ps = drawSection(f.model, sid).primitives.filter((p) => lid && p.source.dimensionId === lid);
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) expect(p.kind === 'fill' ? p.color : colorOf(p)).toBe(RED);
  });
});
