// Míry posuvných dveří podle skutečného kování (docs/navrh-posuvne-dvere.md; zadání uživatele 2026-12-26: mezera mezi
// dvířky, vzdálenost od čela skříně, šířka kolejnic, pojezdy před korpusem).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { dragPlinthSetback } from '../furniture-assembly/shared-setback.ts';
import { fixture } from '../testing/fixture.ts';
import { fittingItems } from './fittings.ts';
import { boardBox, cabinetBox, cabinetFrame, toPlan } from './frame.ts';
import { cabinetLegs } from './leg-clear.ts';
import { legDrag } from './leg-drag.ts';
import { corpusFace, legFrontOf } from './legs.ts';
import { slidingFacts } from './sliding-check.ts';
import { slidingPieces, slidingTracks } from './sliding-tracks.ts';
import { isSlideWing, wingIndex } from './sliding.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-posuvne-dvere 4';
type Any = Record<string, unknown>;

function scene(sliding: Any = {}, size: Any = {}) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 2000, height: 2400, depth: 600, plinth: 80, shelves: 2, doors: 2, ...size },
  });
  const cid = id as string;
  const set = (s: Any) => f.run('cabinet.setSliding', { cabinetId: cid, sliding: s });
  set(sliding);
  const c = () => f.model.cabinets[cid] as Cabinet;
  const wings = () =>
    c()
      .boards.filter(isSlideWing)
      .sort((a, b) => wingIndex(a) - wingIndex(b));
  return { f, id: cid, c, wings, set, facts: () => slidingFacts(c())! };
}

describe(P, () => {
  it(`${P}: výchozí kování podle výšky – šatní skříň deska mezi boky, skříňka do 1500 mm malé kování`, () => {
    expect(scene().facts()).toMatchObject({ system: 'board', gap: 20, setback: 11 });
    expect(scene({}, { height: 800, depth: 400 }).facts()).toMatchObject({
      ...{ system: 'small', gap: 6, setback: 5 },
      topRail: { width: 7.5, height: 5.5 },
      bottomRail: { width: 7.5, height: 5.5 },
    });
  });

  it(`${P}: zrcadlo si vezme rámové kování, deska zase deskové; rozpor obou příkaz odmítne`, () => {
    const s = scene({ fill: 'mirror' });
    expect(s.facts()).toMatchObject({ system: 'frame', topRail: { width: 76.5, height: 35 } });
    s.set({ fill: 'board' });
    expect(s.facts().system).toBe('board');
    s.set({ system: 'frame' });
    expect(s.c().sliding!.fill).toBe('mirror');
    expect(() => s.set({ system: 'board', fill: 'glass' })).toThrow(/hliníkový rám/);
  });

  it(`${P}: mezera mezi křídly je v hloubce – křídla se rozestoupí, šířka a překrytí se nezmění`, () => {
    const s = scene();
    const was = s.wings();
    s.set({ gap: 30 });
    const [rear, front] = s.wings();
    expect(rear!.y - (front!.y + front!.thickness)).toBeCloseTo(30, 6);
    expect(rear!.length).toBe(was[0]!.length);
    // Kolejnice se rozšíří s křídly (2 × rozteč 48 + 1,2) a police ustoupí za ni.
    expect(s.facts().topRail.width).toBeCloseTo(97.2, 6);
    const shelf = s.c().boards.find((b) => b.role === 'shelfAdjustable' || b.role === 'shelfFixed')!;
    expect(shelf.y).toBeGreaterThanOrEqual(97);
    s.set({ gap: null });
    expect(s.facts().gap).toBe(20);
  });

  it(`${P}: užší kolejnice stáhne křídla k sobě a uvolní hloubku`, () => {
    const s = scene();
    const was = s.facts();
    s.set({ topRailWidth: 60 });
    expect(s.facts().gap).toBeCloseTo((60 - 1.2) / 2 - 18, 6);
    expect(s.facts().taken).toBeLessThan(was.taken);
  });

  it(`${P}: odsazení mezi boky měří od přední hrany boku, před korpusem mezi korpusem a zadním křídlem`, () => {
    const s = scene({ setback: 25 });
    expect(Math.min(...s.wings().map((b) => b.y))).toBe(25);
    s.set({ system: 'front', setback: 15 });
    const side = s.c().boards.find((b) => b.gen !== undefined && b.orientation === 'side')!;
    const rear = s.wings()[0]!;
    expect(side.y - (rear.y + rear.thickness)).toBe(15);
  });

  it(`${P}: výška kolejnice zkrátí křídlo`, () => {
    const s = scene();
    const was = s.wings()[0]!.width;
    s.set({ topRailHeight: 50, bottomRailHeight: 10 });
    expect(s.wings()[0]!.width).toBeCloseTo(was - 10 - 2.5, 6);
  });

  it(`${P}: jiné kování začne se svými mírami`, () => {
    const s = scene({ gap: 30, setback: 25 });
    s.set({ system: 'front' });
    expect(s.facts()).toMatchObject({ gap: 12, setback: 8 });
  });

  it(`${P}: nemožné míry příkaz odmítne a řekne proč`, () => {
    const s = scene();
    const no = (sliding: Any, why: RegExp) => expect(() => s.set(sliding)).toThrow(why);
    no({ gap: 2 }, /drhla/);
    no({ gap: 40, topRailWidth: 60 }, /křídla nepojme/);
    no({ gap: 40, bottomRailWidth: 20 }, /nepojme 2 koleje/);
    no({ setback: 0 }, /vyčnívala před skříň/);
    no({ setback: 300, gap: 100, topRailWidth: null }, /Hloubka 600 mm nestačí/);
    no({ system: 'front', setback: 2 }, /musí vejít vozík/);
    no({ leaves: 3, tracks: 3, system: 'front' }, /dvou kolejích/);
    no({ system: 'small', bottomRailHeight: 16 }, /skoro prošla/);
  });

  it(`${P}: dveře před korpusem bez místa pod dnem příkaz odmítne, zavěšená skříň projde`, () => {
    const s = scene({}, { plinth: 0 });
    expect(() => s.set({ system: 'front' })).toThrow(/sokl aspoň 60 mm/);
    s.f.run('cabinet.update', { cabinetId: s.id, elevation: 200 });
    s.set({ system: 'front' });
    expect(() => s.f.run('cabinet.update', { cabinetId: s.id, elevation: 0 })).toThrow(/sokl aspoň 60 mm/);
  });

  it(`${P}: skříň s dveřmi před korpusem jde na kolečka i nohy a stojí za vodítkem; bez nich dostane sokl`, () => {
    const s = scene({ system: 'front' });
    const under = (p: Any) => s.f.run('cabinet.setUnderside', { cabinetId: s.id, ...p });
    const guide = () => slidingTracks(s.c()).at(-1)!.box;
    const top = () => s.c().elevation + s.c().corpus!.height;
    for (const [kind, height] of [
      ['caster', 75],
      ['foot', 120],
    ] as const) {
      under({ kind, height });
      expect([s.c().elevation, s.c().corpus!.plinth, top()]).toEqual([height, 0, 2400]);
      const front = Math.min(...fittingItems(s.c()).flatMap((i) => i.boxes.map((b) => b.y)));
      expect(front).toBeGreaterThanOrEqual(guide().y + guide().dy);
    }
    expect(() => under({ kind: 'foot', front: 30 })).toThrow(/vodítko posuvných dveří/);
    expect(() => under({ kind: 'foot', height: 40 })).toThrow(/sokl aspoň 60 mm/);
    under({ kind: 'none' });
    expect([s.c().elevation, s.c().corpus!.plinth, top()]).toEqual([0, 120, 2400]);
  });

  it(`${P}: jiná tloušťka čel křídla přestaví na nové koleje, tenký korpus pro drážku odmítne`, () => {
    const s = scene();
    s.f.run('cabinet.setRole', { cabinetId: s.id, role: 'door', thickness: 25 });
    const fresh = s.wings().map((b) => [b.y, b.thickness]);
    s.f.run('cabinet.setCorpus', { cabinetId: s.id });
    expect(s.wings().map((b) => [b.y, b.thickness])).toEqual(fresh);
    expect(s.wings()[0]!.y - (s.wings()[1]!.y + 25)).toBeCloseTo(s.facts().gap, 6);
    const low = scene({ system: 'smallFront' }, { height: 800, depth: 400 });
    expect(() => low.f.run('cabinet.setRole', { cabinetId: low.id, role: 'carcass', thickness: 16 })).toThrow(
      /skoro prošla/,
    );
  });

  it(`${P}: společný sokl sestavy stojí za vodítkem dveří před korpusem`, () => {
    const s = scene({ system: 'front' });
    const [aid] = s.f.run('assembly.create', { memberIds: [s.id] });
    const [pid] = s.f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
    const plinth = s.f.model.cabinets[pid as string]!;
    const guide = slidingTracks(s.c()).at(-1)!.box;
    const face = cabinetFrame(s.f.model, plinth);
    const y = toPlan(face, 0, cabinetBox(plinth).y).y;
    const back = toPlan(cabinetFrame(s.f.model, s.c()), 0, guide.y + guide.dy).y - 0.01;
    expect(y).toBeGreaterThanOrEqual(back);
    // Ani zadané nebo tažené zapuštění čelo do vodítka nepustí.
    s.f.run('assembly.updateSharedPart', { id: pid, overhang: 0 });
    const now = s.f.model.cabinets[pid as string]!;
    expect(toPlan(cabinetFrame(s.f.model, now), 0, cabinetBox(now).y).y).toBeGreaterThanOrEqual(back);
    const drag = dragPlinthSetback(s.f.model, pid as string, s.c().position.y, { tol: 5 })!;
    expect(drag.overhang).toBeGreaterThanOrEqual(46);
  });

  it(`${P}: boční sokl sestavy vodítko neposune – kolem jde stejně jako bez posuvných dveří`, () => {
    const sides = (system: string) => {
      const s = scene({ system });
      const [aid] = s.f.run('assembly.create', { memberIds: [s.id] });
      const [pid] = s.f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth', returns: 'both' });
      const k = cabinetBox(s.f.model.cabinets[pid as string]!);
      return k.dx;
    };
    expect(sides('front')).toBeCloseTo(sides('board'), 6);
  });

  it(`${P}: ručně zadaná kolečka a nožky u předku ustoupí za vodítko, když přijdou dveře před korpus`, () => {
    const s = scene();
    s.f.run('cabinet.setUnderside', { cabinetId: s.id, kind: 'foot', height: 100, front: 30 });
    s.set({ system: 'front' });
    const guide = () => slidingTracks(s.c()).at(-1)!.box;
    const front = Math.min(...fittingItems(s.c()).flatMap((i) => i.boxes.map((b) => b.y)));
    expect(front).toBeGreaterThanOrEqual(guide().y + guide().dy);
    const legs = scene();
    legs.f.run('cabinet.setCorpus', { cabinetId: legs.id, plinthStyle: 'legs', legs: { front: 30 } });
    legs.set({ system: 'front' });
    const l = cabinetLegs(legs.f.model, legs.c())!;
    const g = slidingTracks(legs.c()).at(-1)!.box;
    expect(Math.min(...l.points.map((p) => p.y)) - l.diameter / 2).toBeGreaterThanOrEqual(g.y + g.dy);
  });

  it(`${P}: tažená přední nožka se přichytí za lištu za vodítkem a do vodítka nejde`, () => {
    const s = scene({}, { plinth: 100 });
    s.f.run('cabinet.setCorpus', { cabinetId: s.id, plinthStyle: 'legs' });
    s.set({ system: 'front' });
    const [rule, face] = [legFrontOf(s.c()), corpusFace(s.c())];
    const drag = (y: number) => legDrag(s.f.model, s.c(), 'leg:1', { y }, false, 5)!;
    expect(drag(face + rule + 3).legs.front).toBe(rule);
    const near = drag(0);
    const g = slidingTracks(s.c()).at(-1)!.box;
    expect(near.at.y - cabinetLegs(s.f.model, s.c())!.diameter / 2).toBeGreaterThanOrEqual(g.y + g.dy);
    s.f.run('cabinet.setCorpus', { cabinetId: s.id, legs: near.legs });
    const put = cabinetLegs(s.f.model, s.c())!.points.find((p) => p.row === 'front')!;
    expect(put.y).toBeCloseTo(near.at.y, 6);
  });

  it(`${P}: tloušťka korpusu, se kterou by přihrádky zmizely, se u posuvných dveří odmítne`, () => {
    const s = scene({}, { width: 700 });
    s.f.run('cabinet.splitSpace', { cabinetId: s.id, path: [], dir: 'cols', count: 8 });
    const was = s.c();
    expect(() => s.f.run('cabinet.setRole', { cabinetId: s.id, role: 'carcass', thickness: 80 })).toThrow();
    expect(s.c()).toEqual(was);
  });

  it(`${P}: tažení zavěšené skříně dolů nepustí dveře před korpusem pod podlahu`, () => {
    const s = scene({}, { plinth: 0 });
    s.f.run('cabinet.update', { cabinetId: s.id, elevation: 200 });
    s.set({ system: 'front' });
    const down = (z: number) => s.f.run('selection.move', { cabinetIds: [s.id], vector: { x: 0, y: 0, z } });
    down(-100);
    expect(s.c().elevation).toBe(100);
    expect(() => down(-100)).toThrow(/sokl aspoň 60 mm/);
  });

  it(`${P}: křídlo mimo rozsah výrobce je jen upozornění`, () => {
    expect(scene().facts().notes).toEqual([]);
    expect(scene({}, { width: 3000 }).facts().notes.join()).toMatch(/1497 mm.*400 až 1200/);
  });
});

describe('navrh-posuvne-dvere 3: tvar kování', () => {
  const Q = 'navrh-posuvne-dvere 3';
  it(`${Q}: malá skříňka má dvě samostatné koleje v drážce, šatní skříň jeden společný profil`, () => {
    const small = slidingTracks(scene({}, { height: 800, depth: 400 }).c());
    expect(small.map((t) => t.profiles.length)).toEqual([2, 2]);
    expect(slidingTracks(scene().c()).map((t) => t.profiles.length)).toEqual([1, 1]);
  });

  it(`${Q}: průřez kolejnice je z tenkých stěn, ne plný kvádr`, () => {
    for (const system of ['board', 'front'])
      for (const t of slidingTracks(scene({ system }).c())) {
        const area = t.profiles.flat().reduce((a, r) => a + (r.y1 - r.y0) * (r.z1 - r.z0), 0);
        expect(area).toBeLessThan(t.box.dy * t.box.dz * 0.5);
      }
  });

  it(`${Q}: před korpusem není před zadním křídlem ani nad přední hranou nic než křídla – kování je za nimi`, () => {
    for (const [system, size] of [
      ['front', {}],
      ['smallFront', { height: 800, depth: 400, plinth: 60 }],
    ] as const) {
      const { c, wings } = scene({ system }, size);
      const front = wings()[1]!;
      for (const q of slidingPieces(c()))
        for (const b of q.parts.flat()) expect(b.y).toBeGreaterThanOrEqual(front.y + front.thickness - 1e-6);
      for (const t of slidingTracks(c())) {
        // Kolejnice zakryje křídlo: zepředu není vidět.
        expect(t.box.z).toBeGreaterThanOrEqual(front.z - 1e-6);
        expect(t.box.z + t.box.dz).toBeLessThanOrEqual(front.z + front.width + 1e-6);
      }
    }
  });

  it(`${Q}: vodítko pod dnem nestojí v soklu ani v noze`, () => {
    const { c } = scene({ system: 'front' });
    const plinth = boardBox(c().boards.find((b) => b.gen === 'plinth')!);
    const low = slidingTracks(c())[0]!.box;
    expect(plinth.y).toBeGreaterThanOrEqual(low.y + low.dy - 1e-6);
  });

  it(`${Q}: rám zrcadla obepíná výplň zepředu i zezadu`, () => {
    const { c, wings } = scene({ fill: 'mirror' });
    const frame = slidingPieces(c()).find((q) => q.id === 'track:frame:0')!;
    const glass = boardBox(wings()[0]!);
    const ys = frame.parts.flat();
    expect(Math.min(...ys.map((b) => b.y))).toBeLessThan(glass.y);
    expect(Math.max(...ys.map((b) => b.y + b.dy))).toBeCloseTo(Math.min(...ys.map((b) => b.y)) + 32, 6);
  });
});
