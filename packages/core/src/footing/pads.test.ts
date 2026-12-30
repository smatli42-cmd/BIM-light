// Patky, základová deska a volný pas (docs/navrh-zaklady.md, etapa Z2): akceptační body 1–6 v jádru.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { aiClient } from '../testing/ai-client.ts';
import { excavations } from './excavation.ts';
import { groundPads } from './stair-pads.ts';
import { footingSlabCuts, foundation, foundationBill, footingQuantities, round2 } from './index.ts';

const N = 'navrh-zaklady Z2';
const open = (key: string) => aiClient(buildSample(findSample(key) as Sample, sequentialIds()));
const pads = (m: Model) => foundation(m).filter((s) => s.pad);
const strips = (m: Model) => foundation(m).filter((s) => !s.pad);
const posts = (m: Model) =>
  Object.values(m.elements).filter((e) => e.category === 'beam' && e.role === 'post');
const bill = (m: Model) => foundationBill(m, () => true);
const volume = (m: Model) =>
  foundation(m)
    .flatMap((s) => s.bodies)
    .reduce((t, b) => t + (polygonsArea(b.shape) * (b.z1 - b.z0)) / 1e9, 0);

describe(`${N}/1: patka pod sloupkem`, () => {
  it(`${N}/1: patka 500 × 500 × 800 má 0,20 m³, horní líc −0,300 a spáru −1,100`, () => {
    const m = open('zaklady-patky').model();
    expect(pads(m)).toHaveLength(2);
    for (const s of pads(m)) {
      expect(footingQuantities(s).concrete).toBeCloseTo(0.2, 6);
      expect([s.range.top, s.range.bottom]).toEqual([-300, -1100]);
      expect(s.footing.place).toEqual({ on: 'host' });
    }
  });

  it(`${N}/1: sloupek posunu, patka jde s ním; otočený sloupek otočí i patku`, () => {
    const ai = open('zaklady-patky');
    const post = posts(ai.model())[0]!;
    const of = () => pads(ai.model()).find((s) => s.post?.id === post.id)!.pad!;
    const { at, angle: was } = of();
    ai.call('selection.move', { beamIds: [post.id], vector: { x: 300, y: -200 } });
    expect(of().at).toEqual({ x: at.x + 300, y: at.y - 200 });
    ai.call('selection.transform', { beamIds: [post.id], rotate: { center: of().at, angleDeg: 30 } });
    expect(of().angle).toBeCloseTo(was + 30, 4);
    expect(of().at.x).toBeCloseTo(at.x + 300, 3);
  });

  it(`${N}/1: patka posunutá sama se od sloupku odsadí a jde s ním dál; Vrátit ji srovná`, () => {
    const ai = open('zaklady-patky');
    const [s] = pads(ai.model());
    const id = s!.footing.id;
    ai.call('selection.move', { footingIds: [id], vector: { x: 40, y: 25 } });
    const now = () => foundation(ai.model()).find((x) => x.footing.id === id)!;
    expect(now().pad!.at).toEqual({ x: s!.pad!.at.x + 40, y: s!.pad!.at.y + 25 });
    expect(now().footing.place.on).toBe('host');
    ai.call('selection.move', { beamIds: [s!.post!.id], vector: { x: 1000, y: 0 } });
    expect(now().pad!.at.x).toBeCloseTo(s!.pad!.at.x + 1040, 6);
    ai.call('footing.alignToWall', { footingIds: [id] });
    expect(now().pad!.at.x).toBeCloseTo(s!.pad!.at.x + 1000, 6);
    expect(now().footing.manual).toBeUndefined();
  });

  it(`${N}/1: smazaný sloupek vezme patku s sebou, ručně upravená zůstane na místě`, () => {
    const ai = open('zaklady-patky');
    const [a, b] = pads(ai.model());
    ai.call('footing.update', { footingIds: [b!.footing.id], offset: 50 });
    const at = foundation(ai.model()).find((s) => s.footing.id === b!.footing.id)!.pad!.at;
    ai.call('selection.delete', { beamIds: [a!.post!.id, b!.post!.id] });
    const left = pads(ai.model());
    expect(left.map((s) => s.footing.id)).toEqual([b!.footing.id]);
    expect(left[0]!.footing.place).toEqual({ on: 'point', at, angle: left[0]!.pad!.angle });
  });

  it(`${N}/1: Jde se sloupkem vypnout a zapnout nechá patku na místě`, () => {
    const ai = open('zaklady-patky');
    const [s] = pads(ai.model());
    const ids = [s!.footing.id];
    const now = () => foundation(ai.model()).find((x) => x.footing.id === ids[0])!;
    ai.call('footing.update', { footingIds: ids, followWall: false });
    expect(now().footing.place.on).toBe('point');
    expect(now().pad!.at).toEqual(s!.pad!.at);
    expect(now().range).toEqual(s!.range);
    ai.call('footing.update', { footingIds: ids, followWall: true });
    expect(now().post?.id).toBe(s!.post!.id);
    expect(now().pad!.at).toEqual(s!.pad!.at);
  });
});

describe(`${N}/2: základová deska`, () => {
  it(`${N}/2: nová deska domu je základová; deska založená dřív jako nosná se nezmění`, () => {
    const ai = open('zaklady');
    const slab = Object.values(ai.model().elements).find((e) => e.category === 'slab')!;
    expect(slab).toMatchObject({ slabFunction: 'base' });
    ai.call('slab.update', { slabIds: [slab.id], slabFunction: 'structure' });
    const before = round2(volume(ai.model()));
    const old = Object.values(ai.model().elements).find((e) => e.id === slab.id);
    expect(old).toMatchObject({ slabFunction: 'structure' });
    ai.call('footing.update', { footingIds: [strips(ai.model())[0]!.footing.id], bottom: -1300 });
    expect(ai.model().elements[slab.id]).toEqual(old);
    expect(round2(volume(ai.model()))).toBe(before);
  });
});

describe(`${N}/3: štěrk končí u líce základu`, () => {
  it(`${N}/3: štěrk 12,39 m³ ve výkazu, ne plocha celé desky; patka v desce ho ubere dál`, () => {
    const ai = open('zaklady');
    const gravel = () => bill(ai.model()).find((r) => r.element === 'štěrk pod deskou')!;
    expect(gravel().base).toBeCloseTo(12.39, 2);
    const slab = Object.values(ai.model().elements).find((e) => e.category === 'slab')!;
    const storeyId = slab.storeyId;
    const was = gravel().base!;
    // Patka uprostřed pokoje sahá od spodku betonu desky (−0,300) dolů, štěrk 150 pod ní zmizí.
    ai.call('footing.create', { storeyId, at: { x: 2500, y: 1500 } });
    const [pad] = pads(ai.model());
    expect(pad!.values.top.at).toBe('slab');
    ai.call('footing.resize', { footingId: pad!.footing.id, width: 1500, length: 1500, own: true });
    expect(was - gravel().base!).toBeCloseTo(1.5 * 1.5 * 0.15, 1);
    expect(footingSlabCuts(ai.model(), slab as never).length).toBeGreaterThan(5);
  });
});

describe(`${N}/4: pas kreslený čarou`, () => {
  it(`${N}/4: dva úseky zídky se v rohu spojí jako pod stěnami, beton je jednou`, () => {
    const m = open('zaklady-patky').model();
    const free = strips(m).filter((s) => s.footing.place.on === 'line');
    expect(free).toHaveLength(2);
    expect(free[0]!.ends).toEqual({ start: 'free', end: 'joined' });
    expect(free[1]!.ends).toEqual({ start: 'joined', end: 'free' });
    // Šířka 400, volné konce přesahují o 150, roh se počítá jednou.
    const area = 0.4 * (9.4 + 0.15 + 0.2) + 0.4 * (3.6 + 0.15 - 0.2);
    const got = free.reduce((t, s) => t + footingQuantities(s).concrete, 0);
    expect(got).toBeCloseTo(area * 0.8, 4);
  });
});

describe(`${N}/5: změna rozměru`, () => {
  it(`${N}/5: šířka a délka 600 změní typ, tedy obě patky, a název jde s rozměrem`, () => {
    const ai = open('zaklady-patky');
    const [s] = pads(ai.model());
    ai.call('footing.resize', { footingId: s!.footing.id, width: 600, length: 600 });
    expect(pads(ai.model()).map((x) => round2(footingQuantities(x).concrete))).toEqual([0.29, 0.29]);
    expect(ai.model().footingTypes[s!.type.id]!.name).toBe('Patka 600 × 600');
  });

  it(`${N}/5: vlastní rozměr platí jen pro kus a zůstane mu i po změně typu`, () => {
    const ai = open('zaklady-patky');
    const [a, b] = pads(ai.model());
    ai.call('footing.resize', { footingId: a!.footing.id, width: 700, own: true });
    ai.call('footing.resize', { footingId: b!.footing.id, width: 600, length: 600 });
    const size = (id: string) =>
      Object.values(foundation(ai.model()).find((s) => s.footing.id === id)!.pad!.sizes)[0];
    expect(size(a!.footing.id)).toMatchObject({ width: 700, length: 600 });
    expect(size(b!.footing.id)).toMatchObject({ width: 600, length: 600 });
    ai.call('footing.resetManual', { footingIds: [a!.footing.id] });
    expect(size(a!.footing.id)).toMatchObject({ width: 600, length: 600 });
  });

  it(`${N}/5: pas podle stěny se rozšíří na obě strany stejně a drží stěnu`, () => {
    const ai = open('zaklady');
    const s = strips(ai.model())[0]!;
    ai.call('footing.resize', { footingId: s.footing.id, width: 700 });
    const t = ai.model().footingTypes[s.type.id]!;
    expect(t.parts[1]!.width).toMatchObject({ from: 'host', left: 200, right: 200 });
    expect(t.name).toBe('Pas 700 s bedněním');
  });
});

describe(`${N}/6: patky schodiště`, () => {
  it(`${N}/6: ve výkazu základů má každá patka schodiště jeden řádek a svůj beton`, () => {
    const rows = bill(open('zaklady-patky').model()).filter((r) => r.element.startsWith('patka schodiště'));
    expect(rows.map((r) => r.element).sort()).toEqual(['patka schodiště', 'patka schodiště pod nástupem']);
    expect(rows.find((r) => r.element.endsWith('nástupem'))!.concrete).toBeCloseTo(1.1 * 0.5 * 0.8, 4);
  });

  it(`${N}/6: výkop patky schodiště je jen v jejím podlaží a jeho objem je beton patky`, () => {
    const m = open('zaklady-patky').model();
    const pads = groundPads(m);
    const stairs = new Set(pads.map((p) => p.stairId));
    const under = (storeyId?: string) =>
      excavations(m, storeyId).filter((e) => e.sourceIds.some((id) => stairs.has(id)));
    const own = under(pads[0]!.storeyId);
    expect(own).toHaveLength(pads.length);
    expect(under()).toEqual(own);
    for (const id of Object.keys(m.storeys).filter((s) => s !== pads[0]!.storeyId))
      expect(under(id)).toEqual([]);
    const rows = bill(m).filter((r) => r.element.startsWith('patka schodiště'));
    const concrete = rows.reduce((t, r) => t + (r.concrete ?? 0), 0);
    expect(own.reduce((t, e) => t + e.structures, 0)).toBeCloseTo(concrete, 3);
  });

  it(`${N}/6: pas přes patku schodiště jí uhne, beton v průniku je jednou`, () => {
    const ai = open('zaklady-patky');
    const pad = groundPads(ai.model()).find((p) => p.under === 'start')!;
    const [a, , c] = pad.outline;
    const mid = { x: (a!.x + c!.x) / 2, y: (a!.y + c!.y) / 2 };
    const [id] = ai.call<string[]>('footing.create', {
      storeyId: pad.storeyId,
      path: { kind: 'line', start: { x: mid.x - 1200, y: mid.y }, end: { x: mid.x + 1200, y: mid.y } },
      typeId: 'strip-400',
      top: { at: 'level', offset: pad.top },
      bottom: pad.bottom,
      extension: 0,
    });
    const s = foundation(ai.model()).find((x) => x.footing.id === id)!;
    const across = Math.abs(a!.x - c!.x);
    expect(footingQuantities(s).concrete).toBeCloseTo(
      ((0.4 * (2400 - across)) / 1000) * ((pad.top - pad.bottom) / 1000),
      4,
    );
  });
});
