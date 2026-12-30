// Podkroví (P10) na dalších pokojích ze zkušebních staveb 30. 12. 2026: valba, malé měřítko řezu, střecha až k podlaze.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture, room } from '../testing/fixture.ts';
import { solvedCeiling } from './solve.ts';
import { atticRoom } from './testing-attic.ts';

const P = 'navrh-podhledy P10';

function cut(t: ReturnType<typeof atticRoom>, id: string, scale: number) {
  const [sid = ''] = t.f.run('section.create', { start: vec(-1000, 3000), end: vec(6200, 3000), scale });
  const own = drawSection(t.f.model, sid).primitives.filter((p) => p.source.elementId === id);
  return (role: string) => own.filter((p) => p.source.role === role);
}
const texts = (list: readonly Primitive[]) =>
  list.flatMap((p) => (p.kind === 'text' ? [{ text: p.text, at: p.at, h: p.heightMm }] : []));

function made(path: string, knee?: number) {
  const t = atticRoom(40, knee);
  const [id = ''] = t.f.run('ceiling.create', { roomId: t.roomId, clearHeight: 2500, attic: path });
  return { ...t, id };
}

describe(`${P}: další pokoje`, () => {
  it(`${P} / 3: vodorovná část pod valbou nemá osten po nároží k předstěně`, () => {
    const f = fixture();
    const walls = room(f, 5200, 8000);
    f.run('wall.move', { wallIds: walls, vector: vec(10000, 0) });
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-cold-160', shape: 'hip', slope: 40, refOffset: 700 },
      rect: { a: vec(9700, -300), b: vec(15500, 8300) },
    });
    f.run('wall.attachRoof', { wallIds: walls, roofId });
    const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(12600, 2000) });
    const [id = ''] = f.run('ceiling.create', { roomId, clearHeight: 2500, attic: 'collar' });
    f.run('ceiling.setAttic', { ceilingId: id, path: 'front' });
    const xs = solvedCeiling(f.model, id)!.regions.flatMap((r) =>
      r.polygons.flatMap((p) => p.outer.map((q) => q.x)),
    );
    expect(Math.min(...xs)).toBeCloseTo(11906.6, 0);
    expect(Math.max(...xs)).toBeCloseTo(13293.4, 0);
  });

  it(`${P} / 7: v řezu 1 : 100 čára kolínka nevede přes číslo řetězu; kam se nevejde, kolínko se nekótuje`, () => {
    const dims = (path: string) => {
      const t = made(path);
      return cut(t, t.id, 100)('míry podkroví');
    };
    const list = dims('collar');
    // Svislé čáry delší než odkazová čárka = kótovací čára kolínka.
    const line = list.find(
      (p) => p.kind === 'line' && p.points.length === 2 && Math.abs(p.points[0]!.y - p.points[1]!.y) > 800,
    );
    const first = texts(list)[0]!;
    const half = (first.text.length * first.h * 0.62 * 100) / 2;
    expect(first.text).toBe('1 906,8');
    expect(first.at.x - half).toBeGreaterThanOrEqual(line?.kind === 'line' ? line.points[0]!.x : Infinity);
    expect(texts(dims('front'))).toHaveLength(3);
  });

  it(`${P} / 7: v řezu 1 : 20 zůstanou kóta kolínka i číslo na svém místě`, () => {
    const t = made('collar');
    const dims = texts(cut(t, t.id, 20)('míry podkroví'));
    expect(dims.map((x) => x.text)).toEqual(['1 906,8', '1 386,4', '1 906,8', '900']);
    expect(dims[0]!.at.x).toBeCloseTo(1000 + 1906.8 / 2, 0);
  });

  it(`${P} / 7: popis hranice 1300 se do užšího místa zkrátí`, () => {
    const text = (path: string, scale: number, knee?: number) => {
      const t = made(path, knee);
      return texts(cut(t, t.id, scale)('hranice započítané plochy')).map((x) => x.text);
    };
    expect(text('collar', 20)).toEqual(['hranice 1 300 mm (započítaná plocha)']);
    expect(text('front', 100)).toEqual(['h = 1 300 mm']);
  });

  it(`${P} / 7: v řezu 1 : 100 leží čísla řetězu pod šikminami a popis hranice mimo vršek předstěny`, () => {
    const t = atticRoom(40, 0);
    const [id = ''] = t.f.run('ceiling.create', { roomId: t.roomId, clearHeight: 2150, attic: 'collar' });
    const list = texts(cut(t, id, 100)('míry podkroví'));
    const slope = Math.tan((40 * Math.PI) / 180);
    expect(list).toHaveLength(3);
    for (const x of list) {
      const half = (x.text.length * x.h * 0.62 * 100) / 2;
      const roof = Math.min(x.at.x - half - 1000, 6200 - x.at.x - half) * slope;
      expect(roof, x.text).toBeGreaterThanOrEqual(x.at.y + (x.h * 100) / 2 - 1);
    }
    const front = made('front');
    const [label] = texts(cut(front, front.id, 100)('hranice započítané plochy'));
    expect(label!.at.y + (label!.h * 100) / 2).toBeLessThan(1300);
  });

  it(`${P} / 7: výkres podkroví nemá výškové kóty přes střechu; rovný podhled je má a přepnutí je ubere i vrátí`, () => {
    const t = atticRoom();
    const [ceilingId = ''] = t.f.run('ceiling.create', { roomId: t.roomId, clearHeight: 2500 });
    const dims = () => Object.values(t.f.model.sectionDims).length;
    const viewId = Object.values(t.f.model.views).find((v) => v.kind === 'ceiling')?.id;
    t.f.run('ceiling.createSheet', { viewId });
    expect(dims()).toBe(2);
    t.f.run('ceiling.setAttic', { ceilingId, path: 'front' });
    expect(dims()).toBe(0);
    t.f.run('ceiling.createSheet', { viewId });
    expect(dims()).toBe(0);
    t.f.run('ceiling.setAttic', { ceilingId, path: 'off' });
    expect(dims()).toBe(2);
  });

  it(`${P} / 3: u střechy až k podlaze předstěna nepřibude a program řekne proč`, () => {
    const t = made('collar', 0);
    const r = t.f.editor.execute('ceiling.setAttic', { ceilingId: t.id, path: 'front' });
    expect(r.ok && r.notes?.join(' ')).toContain('střecha sahá až k podlaze, nízká stěna tu není');
  });
});
