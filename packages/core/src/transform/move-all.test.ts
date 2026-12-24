// Posun celého výběru najednou (revize 2026-12-24 RD-73): kresba je tatáž, jen posunutá. Prvek, který odnese
// jeho nositel (kóta na stěně), se nesmí posunout dvakrát.
import { describe, expect, it } from 'vitest';
import { dimensionLine } from '../dimension/align.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';

const R = 'revize 2026-12-24 RD-73';

describe(`${R}: posun kóty spolu s kótovaným prvkem`, () => {
  it.each([
    [
      'vzdálenost stěn',
      (a: string, b: string) => ({ kind: 'linear', refs: [a, b].map((wallId) => ({ wallId, face: 'ref' })) }),
    ],
    ['délka stěny', (a: string) => ({ kind: 'length', ref: { wallId: a, face: 'ref' } })],
  ])(`${R}: %s – čára se posune se stěnami jednou, samotná kóta posune jen čáru`, (_n, params) => {
    const f = fixture();
    const [a, b] = [f.line(vec(0, 0), vec(0, 3000)), f.line(vec(4000, 0), vec(4000, 3000))];
    const [id = ''] = f.run('dimension.create', { ...params(a, b), viewId: f.viewId });
    const at = () => {
      const d = f.model.dimensions[id];
      return (d && dimensionLine(f.model, d)?.start) ?? vec(NaN, NaN);
    };
    const p = at();
    f.run('selection.move', { wallIds: [a, b], dimensionIds: [id], vector: vec(2500, 700) });
    expect(at().x).toBeCloseTo(p.x + 2500, 3);
    expect(at().y).toBeCloseTo(p.y + 700, 3);
    const c = at();
    f.run('selection.move', { dimensionIds: [id], vector: vec(-400, -300) });
    expect(Math.abs(at().x - c.x) + Math.abs(at().y - c.y)).toBeGreaterThan(299);
  });
});

/** Dvoupodlažní dům s plochou střechou: atiky stojí nad stěnami podlaží pod nimi, na téže čáře. */
function flatRoof() {
  const f = fixture();
  const ring = [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)];
  const walls = (storeyId: string, height?: object) =>
    f.run('wall.chain', { storeyId, typeId: f.type('Zdivo 300'), points: ring, closed: true, ...height });
  const lower = walls(f.storeyId);
  const [top = ''] = f.run('storey.create', { name: 'Střecha', elevation: 3000, height: 3000 });
  const parapets = walls(top, {
    height: { baseStoreyId: top, baseOffset: 0, top: { kind: 'height', value: 800 } },
  });
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const at = { storeyId: top, typeId, slabFunction: 'roof', topOffset: 0 };
  const [slab = ''] = f.run('slab.create', { ...at, walls: { wallIds: parapets } });
  return { f, lower, parapets, slab };
}
const linked = (f: ReturnType<typeof fixture>, id: string) => {
  const s = f.model.elements[id];
  return s?.category === 'slab' ? new Set((s.edges ?? []).flatMap((e) => e.link?.wallIds ?? [])) : null;
};

describe('revize 2026-12-24 RD-74: plochá střecha drží své atiky', () => {
  const MIRROR = { a: vec(9000, 0), b: vec(9000, 1000) };
  it.each([
    ['posun', 'selection.move', { vector: vec(1000, 1000) }],
    ['zrcadlení', 'selection.transform', { mirror: MIRROR }],
    ['otočení', 'selection.transform', { rotate: { center: vec(0, 0), angleDeg: 90 } }],
  ])('RD-74: %s celého domu nepřepojí střechu z atik na stěny pod ní', (_n, name, params) => {
    const { f, lower, parapets, slab } = flatRoof();
    expect(linked(f, slab)).toEqual(new Set(parapets));
    f.run(name, { wallIds: [...lower, ...parapets], slabIds: [slab], ...params });
    expect(linked(f, slab)).toEqual(new Set(parapets));
  });

  it.each([
    ['posunutá', 'selection.copy', { vector: vec(20000, 0) }],
    ['zrcadlená', 'selection.transform', { mirror: MIRROR, copy: true }],
  ])('RD-74: %s kopie domu má střechu na kopiích atik', (_n, name, params) => {
    const { f, lower, parapets, slab } = flatRoof();
    const made = f.run(name, { wallIds: [...lower, ...parapets], slabIds: [slab], ...params });
    const copy = made.find((id) => f.model.elements[id]?.category === 'slab') ?? '';
    const ids = [...(linked(f, copy) ?? [])];
    expect(ids).toHaveLength(4);
    const storey = f.model.elements[slab]?.storeyId;
    expect(ids.every((id) => made.includes(id) && f.wall(id).storeyId !== f.storeyId)).toBe(true);
    expect(storey).not.toBe(f.storeyId);
  });

  it('RD-74: posunutý roh obrysu nechá ostatní hrany na atikách', () => {
    const { f, parapets, slab } = flatRoof();
    f.run('slab.moveVertex', { slabId: slab, index: 0, point: vec(900, 900) });
    const ids = [...(linked(f, slab) ?? [])];
    expect(ids).toHaveLength(2);
    expect(ids.every((id) => parapets.includes(id))).toBe(true);
  });
});

describe('revize 2026-12-24 RD-75: kopie stěn z víc podlaží', () => {
  it.each([
    ['posunutá', 'selection.copy', { vector: vec(20000, 0) }],
    ['otočená', 'selection.transform', { rotate: { center: vec(-9000, 0), angleDeg: 90 }, copy: true }],
  ])('RD-75: %s kopie stojí na podlaží svého originálu ve stejné výšce', (_n, name, params) => {
    const { f, lower, parapets } = flatRoof();
    const walls = [...lower, ...parapets];
    const made = f.run(name, { wallIds: walls, ...params });
    const at = (ids: readonly string[]) => ids.map((id) => [f.wall(id).storeyId, f.wall(id).height]);
    expect(at(made.slice(0, 8))).toEqual(at(walls));
  });
});
