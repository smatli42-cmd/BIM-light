// Úpravy čalounění, které by dřív prošly potichu (docs/STAV-calouneni.md 2, 5, 7, 8): neznámá míra vzoru, sklo,
// nevhodný vzor společného sedáku, změna dílce, zrcadlení střední příčky a mezipaměť kresby i otevřených dvířek.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { cabinetFittingsQuery } from '../queries/cabinet-fittings.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetClashes } from './clash.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { placedPartSolids } from './custom-part.ts';
import { cabinetFrame } from './frame.ts';
import { mirroredCabinet } from './mirror.ts';
import { openCabinetSolids } from './open.ts';
import type { Board, Cabinet } from './types.ts';
import { planView, upholsteryPlan } from './upholstery-section.ts';
import { upholsteryGrid, upholsteryParts } from './upholstery.ts';

const P = 'STAV-calouneni';

function box() {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  const [id] = f.run('cabinet.create', { ...at, width: 800, height: 700, depth: 400, doors: 1 });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const board = (ok: (b: Board) => boolean) => c().boards.find(ok) as Board;
  const add = (b: Board, p: object = {}) =>
    f.run('cabinet.addFitting', { cabinetId: id, kind: 'upholstery', host: b.id, ...p });
  const err = (name: string, p: object) => {
    const r = f.editor.execute(name, p);
    return r.ok ? '' : r.error.message;
  };
  const upd = (p: object) => err('cabinet.updateFitting', { cabinetId: id, fittingId: 'k1', ...p });
  return { f, id: id as string, c, board, add, err, upd };
}
const top = (b: Board) => b.orientation === 'flat';
const door = (b: Board) => b.role === 'door';

describe('Čalounění: úpravy a mezipaměť', () => {
  it(`${P} 2: neznámá míra vzoru je chyba s nabídkou, převzatá míra pošle na odsazení a tloušťku`, () => {
    const s = box();
    s.add(s.board(top), { part: { template: 'upholstery-channels-v' } });
    expect(s.upd({ params: { roztec: 150 } })).toMatch(/params: míru roztec vzor .* nemá \(.*rozteč/);
    expect(s.upd({ params: { šířka: 100 } })).toMatch(/šířka čalounění přebírá od desky/);
    expect(s.upd({ params: { rozteč: 150 } })).toBe('');
    // Míra, kterou nový vzor nemá, z dřívějška nevadí.
    expect(s.upd({ part: { template: 'upholstery-plain' } })).toBe('');
  });

  it(`${P} 7: dvířka změněná na sklo – kontrola čalounění na skle nahlásí`, () => {
    const s = box();
    const d = s.board(door);
    s.add(d);
    expect(cabinetClashes(s.f.model)).toEqual([]);
    const c = s.c();
    const boards = c.boards.map((b) => (b.id === d.id ? { ...b, role: 'glass' as const } : b));
    const m = { ...s.f.model, cabinets: { ...s.f.model.cabinets, [s.id]: { ...c, boards } } };
    expect(cabinetClashes(m).map((x) => x.message)).toEqual([expect.stringMatching(/na skle nebo zrcadle/)]);
  });

  it(`${P} 2: přesun na jinak otočený dílec vezme jeho výchozí stranu, dotaz hlásí stranu skutečnou`, () => {
    const s = box();
    s.add(s.board(top), { side: 'bottom' });
    expect(s.upd({ host: s.board(door).id })).toBe('');
    const sides = () => {
      const r = cabinetFittingsQuery.run(s.f.model, { cabinetId: s.id }) as {
        cabinets: { fittings: { side?: string }[] }[];
      };
      return r.cabinets[0]!.fittings.map((x) => x.side);
    };
    expect(sides()).toEqual(['front']);
    expect(s.upd({ host: s.board(top).id, side: 'front' })).toMatch(/jen na straně top nebo bottom/);
  });

  it(`${P} 2: čalounění příčky v ose skříně se zrcadlí na druhou stranu`, () => {
    const s = box();
    const { gen: _g, ...bok } = s.board((b) => b.orientation === 'side');
    const mid: Board = { ...bok, id: 'osa', x: 391 };
    const x = { id: 'k1', kind: 'upholstery' as const, host: 'osa', inset: { left: 100 } };
    const { corpus: _c, ...plain } = s.c();
    const c = { ...plain, boards: [...plain.boards, mid], fittings: [x] } as Cabinet;
    const out = mirroredCabinet(c, c.boards);
    const side = (k: Cabinet) => upholsteryGrid(k, mid, k.fittings![0]!).side;
    expect([side(c), side(out)]).toEqual(['right', 'left']);
    expect(out.fittings![0]!.inset).toEqual({ right: 100 });
  });

  it(`${P} 5: posunutá skříň kreslí půdorys z téhož výpočtu, jen posunutý`, () => {
    const s = box();
    s.add(s.board(top), { part: { template: 'upholstery-squares' } });
    const pen = { width: 1 } as never;
    const plan = (position: { x: number; y: number }) => {
      const c = { ...s.c(), position };
      const [p] = upholsteryParts(s.f.model, c, cabinetFrame(s.f.model, c), c.fittings![0]!);
      const lines = upholsteryPlan(c.id, p!, { line: pen, seams: pen });
      const views = placedPartSolids(p!, null).flatMap((x) => (x.mesh ? [planView(x.mesh)] : []));
      return { views, pts: lines.flatMap((l) => (l.kind === 'line' ? l.points : [])) };
    };
    const [a, b] = [plan({ x: 0, y: 0 }), plan({ x: 2000, y: 1000 })];
    expect(a.pts.length).toBeGreaterThan(100);
    expect(b.pts).toHaveLength(a.pts.length);
    a.pts.forEach((p, i) => {
      expect(b.pts[i]!.x - p.x).toBeCloseTo(2000, 3);
      expect(b.pts[i]!.y - p.y).toBeCloseTo(1000, 3);
    });
    a.views.forEach((v, i) => expect(b.views[i]).toBe(v));
  });

  it(`${P} 2: po změně strany závěsu se otevřené čalounění dvířek přepočte`, () => {
    const s = box();
    const d = s.board(door);
    s.add(d);
    const id = cabinetCustomParts(s.f.model, s.c())[0]!.id;
    const minX = (hinge: 'left' | 'right') => {
      const c = { ...s.c(), boards: s.c().boards.map((b) => (b.id === d.id ? { ...b, hinge } : b)) };
      const pts = openCabinetSolids(s.f.model, c as Cabinet)
        .find((x) => x.boardId === id)!
        .faces.flat();
      return Math.min(...pts.map((p) => p.x));
    };
    expect(minX('right') - minX('left')).toBeGreaterThan(500);
  });
});
