// Výkres kusu z rozhraní (připomínka uživatele 2026-12-26): klik v info boxu, v Nastavit a v Obsahu = příkaz.
import { buildSample, findSample, pieceSections, sequentialIds } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { pickBoard } from '../../session/cabinet-board.ts';
import { activeSectionId } from '../../session/section-windows.ts';
import { Session } from '../../session/session.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { must } from '../../testing/tiny-dom.ts';

installPanelDom();
const { PieceDrawingBox } = await import('./PieceDrawingBox.tsx');
const { Sections } = await import('../content/Sections.tsx');

const T = 'připomínka 2026-12-26, výkres kusu';

/** Scéna výkresu kusu; `clean` = skříň vedle pultu, která výkres ještě nemá. */
function scene() {
  const s = new Session(buildSample(must(findSample('vykres-kusu')), sequentialIds()));
  const by = (mark: string) => must(Object.values(s.model.cabinets).find((c) => c.mark === mark)).id;
  return { s, counter: by('V1'), other: by('S1') };
}

describe(T, () => {
  it(`${T} 1: jeden klik založí základní pohledy, otevře čelo a je to jeden krok Zpět`, () => {
    const { s, other } = scene();
    const before = s.model;
    const p = panel(() => <PieceDrawingBox s={s} id={other} />);
    p.click('piece-drawing-create');
    const d = must(Object.values(s.model.pieceDrawings).find((x) => x.targetId === other));
    const views = pieceSections(s.model, d.id);
    expect(views.map((x) => x.piece.side)).toEqual(['top', 'front', 'left', 'section']);
    expect(activeSectionId(s)).toBe(views[1]?.id);
    s.undo();
    expect(s.model).toBe(before);
  });

  it(`${T} 1: u hotového výkresu zaškrtnutí pohled přidá a odškrtnutí ubere`, () => {
    const { s, counter } = scene();
    const d = must(Object.values(s.model.pieceDrawings).find((x) => x.targetId === counter && !x.parts));
    const sides = () => pieceSections(s.model, d.id).map((x) => x.piece.side);
    const p = panel(() => <PieceDrawingBox s={s} id={counter} />);
    const check = (checked: boolean) => p.fire('piece-view-right', 'change', { currentTarget: { checked } });
    check(true);
    expect(sides()).toContain('right');
    check(false);
    expect(sides()).not.toContain('right');
  });

  it(`${T} 4: výkres jen vybraných dílců`, () => {
    const { s, other } = scene();
    const board = must(s.model.cabinets[other]?.boards[0]).id;
    pickBoard(s, other, board);
    panel(() => <PieceDrawingBox s={s} id={other} />).click('piece-drawing-part');
    const d = must(Object.values(s.model.pieceDrawings).find((x) => x.targetId === other));
    expect(d.parts).toEqual([{ id: other, boards: [board] }]);
  });

  it(`${T} 5: v Obsahu jsou pohledy pohromadě pod názvem kusu a mezi řezy domu nejsou`, () => {
    const { s } = scene();
    const html = panel(() => <Sections s={s} />).show();
    expect(html).toContain('piece-group-V1 Výdejní pult');
    expect(html).toContain('piece-group-Nástavec pultu');
    expect(html).toContain('piece-view-row-čelo');
    expect(html).not.toContain('open-section-V1');
  });
});
