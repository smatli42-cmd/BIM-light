// Značka řezu ve výkresu kusu myší (připomínka uživatele 2026-12-27: „nemůžu nastavit, kde řez bude“; scéna rez-nabytku).
import { drawPieceCuts, pieceSections, type PieceViewSide } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { cutCard } from '../../ui/piece-drawing/cut-card.ts';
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

/** Značka řezu A v pohledu ukázky; pohled přiblížený na celou kresbu, nebo ještě oddálený. */
function marks(key: string, on: PieceViewSide, zoom = 1) {
  const s = sampleSession(key);
  const cuts = Object.keys(s.model.pieceDrawings).flatMap((id) => pieceSections(s.model, id));
  const cut = cuts.find((x) => x.piece.side === 'section')!;
  const view = cuts.find((x) => x.piece.side === on && x.piece.drawingId === cut.piece.drawingId)!;
  const d = driveSection(s, view.id);
  d.paint();
  if (zoom !== 1) Object.assign(d.v, { s: d.v.s * zoom });
  const prims = drawPieceCuts(s.model, view).find((x) => x.cutId === cut.id)!.prims;
  const line = prims.find((p) => p.kind === 'line' && p.source.role !== 'šipka řezu');
  const arrow = prims.find((p) => p.kind === 'fill');
  const text = prims.find((p) => p.kind === 'text');
  if (line?.kind !== 'line' || arrow?.kind !== 'fill' || text?.kind !== 'text') throw new Error('značka');
  return {
    s,
    d,
    cut: () => s.model.sections[cut.id]!,
    line: line.points[0]!,
    arrow: arrow.polygon[0]!,
    text: text.at,
  };
}

const CASES = (['rez-nabytku', 'vykres-kusu'] as const).flatMap((key) =>
  (['front', 'top'] as const).flatMap((on) => [1, 0.5].map((zoom) => [key, on, zoom] as const)),
);

describe('připomínka uživatele 2026-12-27: „ve výkresu kusu nejde kliknout na značku řezu“', () => {
  const Q = 'připomínka uživatele 2026-12-27 / výběr značky řezu';
  it.each(CASES)(
    `${Q}: ukázka %s, pohled %s, přiblížení %s – písmeno i čára vyberou, šipka otočí, najetí to ukáže`,
    (key, on, zoom) => {
      const { s, d, cut, line, arrow, text } = marks(key, on, zoom);
      const look = cut().piece!.look ?? 'right';
      for (const p of [text, line]) {
        s.selection.clear();
        d.move(p.x, p.y);
        expect(d.lit()).toEqual([cut().id]);
        expect(d.hint()).toContain('Klik vybere řez');
        d.click(p.x, p.y);
        expect(s.selection.sections).toEqual([cut().id]);
      }
      expect(cut().piece!.look ?? 'right').toBe(look);
      d.move(arrow.x, arrow.y);
      expect(d.lit()).toEqual([cut().id]);
      expect(d.hint()).toContain('otočí řez');
      d.click(arrow.x, arrow.y);
      expect(cut().piece!.look).toBe(look === 'left' ? 'right' : 'left');
    },
  );

  it(`${Q}: stavový řádek se překreslí, jen když se nápověda značky změní`, () => {
    const { s, d, line, arrow } = marks('rez-nabytku', 'front');
    let states = 0;
    s.subscribe((kind) => void (kind === 'state' && states++));
    const redrawn = (p: { x: number; y: number }) => {
      const before = states;
      d.move(p.x, p.y);
      return states > before;
    };
    expect([line, line, arrow, arrow].map(redrawn)).toEqual([true, false, true, false]);
  });

  it(`${Q}: karta značky řekne název řezu, směr a co udělá klik, šipka a tah`, () => {
    const { s, cut } = marks('rez-nabytku', 'front');
    expect(cutCard(s.model, cut().id)).toMatchObject({
      title: 'Řez A',
      sub: cut().name,
      head: 'pohled doleva',
      rows: [
        ['Klik', 'vybere řez'],
        ['Klik na šipku', 'otočí na pohled doprava'],
        ['Tah', 'posune řez'],
      ],
    });
  });

  it(`${Q}: jde i o 8 px vedle a při vypnutém „Co jde vybrat“`, () => {
    const { s, d, cut, line } = marks('rez-nabytku', 'front');
    s.filter = { ...s.filter, walls: false, dimensions: false, slabs: false, rooms: false };
    d.click(line.x + 8 / d.v.s, line.y);
    expect(s.selection.sections).toEqual([cut().id]);
  });
});
