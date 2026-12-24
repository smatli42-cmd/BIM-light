// Výřez v rámových a skleněných dvířkách (revize 2026-12-24, RN-79): otvor je ve výplni i ve 3D a v pohledu,
// výřez přes rám se odmítne.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView, editorBoardRects } from './editor-view.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';

const N = 'revize 2026-12-24 / RN-79';
const HOLE = { shape: 'rect', x: 400, y: 350, width: 200, depth: 100 } as const;

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 800, height: 700, depth: 400, doors: 1 },
  }) as [string];
  const c = () => f.model.cabinets[id]!;
  const door = () => c().boards.find((b) => b.role === 'door')!;
  const run = (n: string, q: object = {}) => f.run(n, { cabinetId: id, ...q });
  const cut = (p: object = {}) => run('cutout.add', { boardId: door().id, ...HOLE, ...p });
  const solids = () => cabinetSolids(f.model, c()).filter((x) => x.boardId === door().id);
  return { f, id, c, door, run, cut, solids };
}

/** Plocha čela k pozorovateli (mm²): stěny těles v rovině jejich přední strany. */
function faceArea(list: readonly CabinetSolid[]): number {
  return list.reduce((sum, s) => {
    const front = Math.min(...s.faces.flat().map((p) => p.y));
    const face = s.faces.find((q) => q.every((p) => Math.abs(p.y - front) < 0.01))!;
    const a = face.reduce((t, p, i) => {
      const n = face[(i + 1) % face.length]!;
      return t + p.x * n.z - n.x * p.z;
    }, 0);
    return sum + Math.abs(a) / 2;
  }, 0);
}
const styles = (x: ReturnType<typeof cab>) =>
  [
    ['rám s deskou', () => x.run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' })],
    ['rám na čep', () => x.run('cabinet.setFrontStyle', { path: [], template: 'ramove-cep' })],
    ['celoskleněná', () => x.run('cabinet.setGlazing', { path: [], kind: 'frameless' })],
    ['prosklená v rámu', () => x.run('cabinet.setGlazing', { path: [], kind: 'frame' })],
  ] as const;

describe(N, () => {
  for (const [i, name] of ['rám s deskou', 'rám na čep', 'celoskleněná', 'prosklená v rámu'].entries())
    it(`${N}: ${name} – výřez ubere z výplně svou plochu, vlysy zůstanou`, () => {
      const x = cab();
      styles(x)[i]![1]();
      const before = faceArea(x.solids());
      x.cut();
      expect(before - faceArea(x.solids())).toBeCloseTo(200 * 100, 0);
    });

  it(`${N}: lamely – výřez ubere jen lamely, které protíná`, () => {
    const x = cab();
    x.run('cabinet.setFrontStyle', { path: [], template: 'ramove-lamely' });
    const before = faceArea(x.solids());
    x.cut();
    const gone = before - faceArea(x.solids());
    expect(gone).toBeGreaterThan(100 * 100);
    expect(gone).toBeLessThan(200 * 100);
  });

  it(`${N}: v pohledu je obrys otvoru bez švů výplně`, () => {
    const x = cab();
    x.run('cabinet.setFrontStyle', { path: [], template: 'ramove-cep' });
    x.cut();
    const v = drawCabinetEditorView(x.f.model, x.id, 'front')!;
    const { ring } = editorBoardRects(x.f.model, x.c(), 'front').find((r) => r.boardId === x.door().id)!;
    const u0 = Math.min(...ring.map((q) => q.x));
    const z0 = Math.min(...ring.map((q) => q.y));
    const inside = (p: Primitive) =>
      p.kind === 'line' && !/otevírání|skrytý/.test(p.source.role ?? '')
        ? p.points.filter((q) => q.x > u0 + 75 && q.x < u0 + 725 && q.y > z0 + 75 && q.y < z0 + 625)
        : [];
    const pts = v.primitives.flatMap(inside).map((q) => `${Math.round(q.x - u0)},${Math.round(q.y - z0)}`);
    expect([...new Set(pts)].sort()).toEqual(['300,300', '300,400', '500,300', '500,400']);
  });

  it(`${N}: výřez přes rám se odmítne při vložení, posunu i přiřazení rámu`, () => {
    const x = cab();
    x.run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' });
    expect(() => x.cut({ x: 120 })).toThrow(/rámu čela.*výplně/);
    const [cutoutId] = x.cut();
    expect(() => x.run('cutout.move', { boardId: x.door().id, cutoutId, right: 300 })).toThrow(/rámu čela/);
    x.run('cabinet.setFrontStyle', { path: [], styleId: null });
    x.run('cutout.move', { boardId: x.door().id, cutoutId, right: 300 });
    const set = () => x.run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' });
    expect(set).toThrow(/rámu čela/);
    expect(() => x.run('cabinet.setGlazing', { path: [], kind: 'frame' })).toThrow(/rámu čela/);
    x.run('cabinet.setGlazing', { path: [], kind: 'frameless' });
    x.run('cutout.remove', { boardId: x.door().id, cutoutId });
    set();
  });

  it(`${N}: výřez, který po zúžení skříně zasahuje do rámu, nebrání úpravě stylu`, () => {
    const x = cab();
    x.run('cabinet.setFrontStyle', { path: [], template: 'ramove-dub' });
    x.cut();
    x.run('cabinet.setCorpus', { width: 480 });
    const styleId = Object.keys(x.f.model.frontStyles)[0]!;
    x.f.run('frontStyle.update', { styleId, name: 'Rámová – kuchyň' });
    expect(x.f.model.frontStyles[styleId]!.name).toBe('Rámová – kuchyň');
    x.run('cabinet.setFrontStyle', { path: [], styleId });
  });
});
