// Značka řezu ve výkresu kusu myší (připomínka uživatele 2026-12-27: „nemůžu nastavit, kde řez bude“; scéna rez-nabytku).
import { drawPieceCuts, pieceSections, type PieceViewSide } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { driveSection, sampleSession } from '../../testing/section-driver.ts';

const P = 'připomínka uživatele 2026-12-27 / výkres kusu 4';

function drawing(on: PieceViewSide) {
  const s = sampleSession('rez-nabytku');
  const id = Object.keys(s.model.pieceDrawings)[0]!;
  const view = (side: PieceViewSide) => pieceSections(s.model, id).find((x) => x.piece.side === side)!;
  const d = driveSection(s, view(on).id);
  const prims = () => drawPieceCuts(s.model, view(on))[0]!.prims;
  const tip = () => {
    const p = prims().find((x) => x.kind === 'fill');
    return p?.kind === 'fill' ? p.polygon[0]! : { x: 0, y: 0 };
  };
  const end = () => {
    const p = prims().find((x) => x.kind === 'line' && x.source.role === 'značka řezu');
    const [a, b] = p?.kind === 'line' ? p.points : [];
    return { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
  };
  return { s, d, cut: () => view('section'), tip, end };
}

describe(P, () => {
  it.each(['front', 'top'] as const)(
    `${P}: v pohledu %s klik na značku řez vybere, klik na šipku ho otočí`,
    (on) => {
      const { s, d, cut, tip, end } = drawing(on);
      expect(cut().piece.look).toBe('left');
      d.click(end().x, end().y);
      expect(s.selection.sections).toEqual([cut().id]);
      expect(d.names()).toEqual([]);
      d.click(tip().x, tip().y);
      expect(cut().piece).toMatchObject({ at: 600, look: 'right' });
      expect(s.selection.sections).toEqual([cut().id]);
      d.click(tip().x, tip().y);
      expect(cut().piece.look).toBe('left');
    },
  );

  it.each(['front', 'top'] as const)(
    `${P}: v pohledu %s tah řez posune jedním krokem, Esc ho vrátí`,
    (on) => {
      const { s, d, cut, end } = drawing(on);
      const from = end();
      const drag = (dx: number) => {
        d.move(from.x, from.y);
        d.press();
        d.move(from.x + dx, from.y, { alt: true });
        d.paint();
      };
      drag(150);
      expect(d.overlay().prims?.length).toBeGreaterThan(0);
      d.key('Escape');
      d.release();
      expect(cut().piece.at).toBe(600);
      drag(150);
      d.release();
      expect(cut().piece.at).toBeCloseTo(750, 0);
      s.undo();
      expect(cut().piece.at).toBe(600);
    },
  );

  it(`${P}: číslo psané při tahu je přesná poloha`, () => {
    const { d, cut, end } = drawing('front');
    const from = end();
    d.move(from.x, from.y);
    d.press();
    d.move(from.x + 200, from.y);
    for (const k of ['4', '2', '0', 'Enter']) d.key(k);
    d.release();
    expect(cut().piece).toMatchObject({ at: 420, look: 'left' });
  });
});
