// Kopie, zrcadlení a sloučení sestavy nábytku (revize 2026-12-24 RN-5 až RN-12): kopie má vlastní výkres, kóty
// a podlaží, zrcadlení překlopí společné díly, sloučení nehne díly žádné ze sestav.
import { describe, expect, it } from 'vitest';
import { cabinetBox, cabinetFrame, boxOutline } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { assemblyDims } from './user-dims.ts';
import { fixture } from '../testing/fixture.ts';

const BOX = { width: 600, height: 870, depth: 560, plinth: 100 };

function scene(xs = [0, 600]) {
  const f = fixture();
  const cab = (x: number) =>
    f.run('cabinet.create', { storeyId: f.storeyId, ...BOX, point: { x, y: 0 } })[0] as string;
  const ids = xs.map(cab);
  const [aid] = f.run('assembly.create', { memberIds: ids, name: 'Linka' }) as [string];
  const part = (kind: string, extra: object = {}, a = aid) =>
    f.run('assembly.addSharedPart', { assemblyId: a, kind, ...extra })[0] as string;
  const span = (id: string) => {
    const c = f.model.cabinets[id] as Cabinet;
    const xx = boxOutline(cabinetFrame(f.model, c), cabinetBox(c)).map((q) => q.x);
    return [Math.round(Math.min(...xx)) + 0, Math.round(Math.max(...xx)) + 0];
  };
  const asm = (id: string) => {
    const a = f.model.furnitureAssemblies[id];
    if (!a) throw new Error(`sestava ${id} není`);
    return a;
  };
  const other = () => Object.keys(f.model.furnitureAssemblies).find((x) => x !== aid) as string;
  return { f, ids, aid, part, span, asm, other, cab };
}

describe('navrh-atyp-nabytek-2 3.11: sestava v kopii, zrcadle a sloučení', () => {
  it('základ 4: kopie sestavy ani skříně výkres originálu nezmění a nezdvojí', () => {
    const s = scene();
    const [id] = s.ids as [string];
    s.f.run('pieceDrawing.create', { targetId: s.aid });
    s.f.run('pieceDrawing.create', { targetId: id });
    const views = () => JSON.stringify([s.f.model.pieceDrawings, s.f.model.sections]);
    const before = views();
    s.f.run('selection.copy', { cabinetIds: s.ids, vector: { x: 9000, y: 0 } });
    expect(views()).toBe(before);
  });
  it('základ 4: vlastní kóta kopie vede ke kusům kopie', () => {
    const s = scene();
    const top = s.part('topCover');
    const points = [
      { x: 0, y: 0 },
      { x: 1200, y: 0 },
    ];
    s.f.run('assembly.addDim', { assemblyId: s.aid, view: 'plan', points, offset: -300 });
    s.f.run('selection.copy', { cabinetIds: [...s.ids, top], vector: { x: 9000, y: 0 } });
    const pieces = (s.asm(s.other()).dims?.[0]?.refs ?? []).flatMap((r) => (r ? [r.piece] : []));
    expect(pieces.length).toBeGreaterThan(0);
    expect(pieces.filter((p) => s.ids.includes(p) || p === top)).toEqual([]);
  });
  it('základ 4: odsazení delší než díl se odmítne (délka nesmí být záporná)', () => {
    const s = scene();
    const top = s.part('topCover');
    const r = s.f.editor.execute('assembly.updateSharedPart', { id: top, endOffset: -5000 });
    const min = Math.min(...(s.f.model.cabinets[top]?.boards ?? []).map((b) => b.length));
    expect(r.ok ? `přijato, délka dílce ${min}` : 'odmítnuto').toBe('odmítnuto');
  });
  it('základ 4: krycí bok po zrcadlení sestavy na opačné straně', () => {
    const s = scene();
    const side = s.part('sideCover');
    const [a, b] = s.span(side) as [number, number];
    s.f.run('selection.transform', {
      cabinetIds: [...s.ids, side],
      mirror: { a: { x: 0, y: 0 }, b: { x: 0, y: 1000 } },
    });
    expect(s.span(side)).toEqual([-b + 0, -a + 0]);
  });
  it('základ 4: odsazení konce krycí desky po zrcadlení na opačném konci', () => {
    const s = scene();
    const top = s.part('topCover', { endOffset: 300 });
    const [a, b] = s.span(top) as [number, number];
    s.f.run('selection.transform', {
      cabinetIds: [...s.ids, top],
      mirror: { a: { x: 0, y: 0 }, b: { x: 0, y: 1000 } },
    });
    expect(s.span(top)).toEqual([-b + 0, -a + 0]);
  });
  it('základ 4: sestava zkopírovaná s podlažím patří novému podlaží', () => {
    const s = scene();
    const [sid] = s.f.run('storey.duplicate', { storeyId: s.f.storeyId });
    const m = s.f.model.furnitureAssemblies[s.other()];
    expect(m?.memberIds.map((id) => s.f.model.cabinets[id]?.storeyId)).toEqual([sid, sid]);
    expect(m?.storeyId).toBe(sid);
  });
  it('základ 4: sestava vložená na jiné podlaží patří jemu', () => {
    const s = scene();
    const [sid] = s.f.run('storey.insert', { storeyId: s.f.storeyId, where: 'above' });
    s.f.run('selection.copy', { cabinetIds: s.ids, vector: { x: 0, y: 0 }, storeyId: sid });
    expect(s.asm(s.other()).storeyId).toBe(sid);
  });
  it('základ 4: sloučení sestav nehne společným dílem otevřené sestavy', () => {
    const s = scene();
    const t1 = s.part('topCover');
    const two = [s.cab(1200), s.cab(1800)];
    const [b] = s.f.run('assembly.create', { memberIds: two }) as [string];
    const t2 = s.part('topCover', {}, b);
    const was = [s.span(t1), s.span(t2)];
    s.f.run('assembly.create', { memberIds: [s.aid, b] });
    expect([s.span(t1), s.span(t2)]).toEqual(was);
  });
  it('základ 4: druhý kus soklu dostane materiál celého dílu', () => {
    const s = scene();
    const mat = Object.keys(s.f.model.materials)[0] as string;
    const pl = s.part('plinth', { materialId: mat });
    const leg = s.f.run('cabinet.create', {
      storeyId: s.f.storeyId,
      ...BOX,
      point: { x: 1240, y: 0 },
      angle: 270,
    })[0];
    const before = s.f.model.cabinets[pl]?.boards.length ?? 0;
    s.f.run('assembly.addMember', { assemblyId: s.aid, memberIds: [leg] });
    const bs = s.f.model.cabinets[pl]?.boards ?? [];
    expect(bs.length).toBeGreaterThan(before);
    expect(bs.map((x) => x.materialId)).toEqual(bs.map(() => mat));
  });
  it('základ 4: zrcadlená kopie sestavy má krycí bok na druhé straně a kóty na svých kusech', () => {
    const s = scene([0, 600, 1200]);
    const side = s.part('sideCover');
    const top = s.part('topCover', { from: s.ids[0], to: s.ids[1], startOffset: 100 });
    const points = [
      { x: 0, y: 0 },
      { x: 600, y: 0 },
    ];
    s.f.run('assembly.addDim', { assemblyId: s.aid, view: 'plan', points, offset: -300 });
    const was = [side, top].map(s.span);
    const made = s.f.run('selection.transform', {
      cabinetIds: [...s.ids, side, top],
      mirror: { a: { x: 0, y: 0 }, b: { x: 0, y: 1000 } },
      copy: true,
    });
    const mine = made.filter((id) => s.f.model.cabinets[id]?.shared).map(s.span);
    expect(mine.sort()).toEqual(was.map(([a, b]) => [-(b as number) + 0, -(a as number) + 0]).sort());
    const dim = assemblyDims(s.f.model, s.asm(s.other()))[0];
    expect(dim?.value).toBe(600);
  });
  it('základ 4: sokl jen pod ostrůvkem vede po zrcadlení (i kopie) pod týmiž čtyřmi skříňkami', () => {
    const s = scene([0, 600, 1200]);
    const back = (x: number) =>
      s.f.run('cabinet.create', { storeyId: s.f.storeyId, ...BOX, point: { x, y: 3680 }, angle: 180 })[0];
    const front = (x: number) =>
      s.f.run('cabinet.create', { storeyId: s.f.storeyId, ...BOX, point: { x, y: 2560 } })[0];
    const isle = [front(3000), front(3600), back(4200), back(3600)] as string[];
    s.f.run('assembly.addMember', { assemblyId: s.aid, memberIds: isle });
    const id = s.part('plinth', { from: isle[0], to: isle[3] });
    const lengths = (x: string) =>
      (s.f.model.cabinets[x]?.boards ?? []).map((b) => Math.round(b.length)).sort((a, b) => a - b);
    const was = lengths(id);
    expect(was.length).toBeGreaterThan(2);
    const mirror = { a: { x: 0, y: 0 }, b: { x: 0, y: 1000 } };
    const cabinetIds = [...s.ids, ...isle, id];
    const made = s.f.run('selection.transform', { cabinetIds, mirror, copy: true });
    const copy = made.find((x) => s.f.model.cabinets[x]?.shared) as string;
    s.f.run('selection.transform', { cabinetIds, mirror: { a: { x: 9000, y: 0 }, b: { x: 9000, y: 1000 } } });
    expect([lengths(copy), lengths(id)]).toEqual([was, was]);
  });
  it('základ 4: skříňka bez boků a dna nezvedne společný sokl až ke svému stropu', () => {
    const s = scene();
    const id = s.part('plinth');
    const [first] = s.ids as [string];
    const gone = (s.f.model.cabinets[first]?.boards ?? []).filter((b) =>
      ['side-l', 'side-r', 'bottom', 'back'].includes(b.gen ?? ''),
    );
    s.f.run('cabinet.deleteBoards', { cabinetId: first, boardIds: gone.map((b) => b.id) });
    expect(s.f.model.cabinets[id]?.boards.map((b) => b.width)).toEqual([100]);
  });
});
