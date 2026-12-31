// Roh, kde se kaslík v šikmině potká s koncem boční zdi vikýře (nález z praxe 31. 12. 2026): rovný strop dojde ke
// kaslíku po celé tloušťce zdi a šikmina tam skončí. Scéna je vymyšlená.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { exactCutRows } from '../section/content.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { fixture } from '../testing/fixture.ts';
import { CEILING_TYPE_ID } from '../slab-roof/library.ts';
import type { Wall } from '../wall/types.ts';
import { solvedBoxes } from './solve.ts';

/** Vikýř x 5 500–8 500, jeho boční zeď je tlustá 258 a končí v y = 1 300, kousek za kaslíkem (hrana y ≈ 1 249). */
const [X0, X1, THICK, END] = [5500, 8500, 258, 1300] as const;
/** Líc rovného stropu; se šikminou by se sám potkal v y ≈ 1 500. */
const CEILING = 3000;

/** `hole` = o kolik je otvor ve střeše z každé strany užší než vikýř (0 = po vnější líc boční zdi). */
function corner(hole: number) {
  const f = fixture();
  const { storeyId } = f;
  f.run('wall.rectangle', { storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(14000, 12000) });
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 22, refOffset: 2409 },
    rect: { a: vec(0, 0), b: vec(14000, 12000) },
  });
  const [dormer = ''] = f.run('dormer.create', {
    ...{ roofId, edge: 0, along: (X0 + X1) / 2, width: X1 - X0, front: 'facade', frontBase: 0 },
    ...{ frontHeight: 3300, eaveDistance: 0, roofTo: 'slope', slope: 3, window: false },
  });
  f.run('dormer.detach', { dormerIds: [dormer] });
  const open = Object.values(f.model.slabOpenings)[0] as SlabOpening;
  const outline = open.outline.map((p) => vec(p.x < (X0 + X1) / 2 ? X0 + hole : X1 - hole, p.y));
  f.run('slabOpening.setOutline', { openingId: open.id, outline });
  const cheeks = Object.values(f.model.elements).filter(
    (w): w is Wall => w.category === 'wall' && !!w.roofBase,
  );
  for (const w of cheeks) {
    const end = w.path.start.y > w.path.end.y ? 'start' : 'end';
    f.run('wall.moveEndpoint', { wallId: w.id, end, point: vec(w.path[end].x, END) });
  }
  const ceiling = (a: ReturnType<typeof vec>, b: ReturnType<typeof vec>) =>
    f.run('slab.create', {
      ...{ storeyId, typeId: CEILING_TYPE_ID, slabFunction: 'ceiling', rect: { a, b } },
      topOffset: CEILING + 214,
    })[0] ?? '';
  const attic = ceiling(vec(0, 3000), vec(14000, 9000));
  f.run('slab.joinRoof', { slabId: attic, roofId });
  ceiling(vec(X0 + THICK, 300), vec(X1 - THICK, 3000));
  const [typeId] = f.run('beamType.create', { name: 'T', width: 150, height: 200 });
  const at = (x: number) => ({ x, y: 1150, z: 2849 });
  const beam = { storeyId, role: 'beam', typeId, vAlign: 'bottom', start: at(-150), end: at(14150) };
  f.run('beamBox.create', { beamIds: f.run('beam.create', beam) });
  const box = solvedBoxes(f.model)[0]!;
  const edge = 1150 + Math.max(...box.spans.map((s) => Math.abs(s.right.x)), 0);
  /** Kusy v řezu napříč kaslíkem v místě `x`; vodorovná míra je y půdorysu. */
  const cut = (x: number) => {
    const [id = ''] = f.run('section.create', { start: vec(x, 0), end: vec(x, 6000) });
    return exactCutRows(f.model, f.model.sections[id]!);
  };
  return { f, attic, roofId, edge, cut };
}

/** Obě poloviny tloušťky zdi. */
const PLACES = [X0 + 40, X0 + THICK - 40, X1 - THICK + 40, X1 - 40];

describe('nálezy z praxe 31. 12. / kaslík u konce boční zdi vikýře', () => {
  it.each(PLACES)('otvor po vnější líc zdi: deska rovného stropu dojde až ke zdi (x = %i)', (x) => {
    const { attic, cut } = corner(0);
    const slab = cut(x).find((r) => r.elementId === attic)!;
    const board = slab.pieces.filter((p) => p.bottom < CEILING + 1);
    expect(Math.min(...board.map((p) => p.u0))).toBeCloseTo(END, 0);
  });

  it.each(PLACES)('otvor po vnitřní líc zdi: šikmina za kaslíkem pod rovný strop nesahá (x = %i)', (x) => {
    const { attic, roofId, edge, cut } = corner(THICK);
    const rows = cut(x);
    const roof = rows.find((r) => r.elementId === roofId)!;
    const low = roof.pieces.filter((p) => p.u1 > edge + 1 && p.bottom < CEILING - 1 && p.u0 > edge - 60);
    expect(low).toEqual([]);
    const board = rows.find((r) => r.elementId === attic)!.pieces.filter((p) => p.bottom < CEILING + 1);
    expect(Math.min(...board.map((p) => p.u0))).toBeCloseTo(END, 0);
  });
});
