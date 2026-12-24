// Celý dům s krovem posunutý, otočený, zrcadlený a zkopírovaný (docs/revize/2026-12-24-data-ai.md): krov dál
// patří střeše, trámy drží svá umístění a nic nepřibude.
import { describe, expect, it } from 'vitest';
import type { Beam } from '../beam/types.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems } from '../rules/items.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { signedArea } from '../slab/geometry.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';

const beams = (m: Model) => Object.values(m.elements).filter((e): e is Beam => e.category === 'beam');

/** Všechno z modelu ve tvaru výběru. */
function everything(m: Model): Record<string, string[]> {
  const sel: Record<string, string[]> = {};
  for (const it of allItems(m)) {
    const key = CROSS_RULES[it.kind]?.selectionKey;
    if (key) (sel[key] ??= []).push(it.id);
  }
  return sel;
}

function run(m: Model, name: string, params: Record<string, unknown>): Model {
  const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const r = e.execute(name, { ...everything(m), ...params });
  if (!r.ok) throw new Error(r.error.message);
  return e.model;
}

/** Model, jehož trámy nemají umístění (stojí volně). */
function unplaced(m: Model): Model {
  const free = beams(m).map(({ place: _p, ...b }) => [b.id, b] as const);
  return { ...m, elements: { ...m.elements, ...Object.fromEntries(free) } };
}

const count = <T>(list: readonly T[], key: (x: T) => string) => {
  const out: Record<string, number> = {};
  for (const x of list) out[key(x)] = (out[key(x)] ?? 0) + 1;
  return out;
};
const MIRROR = { mirror: { a: vec(3000, 0), b: vec(3000, 1000) } };
const TURN = { rotate: { center: vec(0, 0), angleDeg: 90 } };
const WAYS: [string, string, Record<string, unknown>][] = [
  ['posun', 'selection.move', { vector: vec(1000, 500) }],
  ['otočení o 90°', 'selection.transform', TURN],
  ['zrcadlení', 'selection.transform', MIRROR],
];
const model = (key: string) =>
  buildSample(
    SAMPLES.find((s) => s.key === key)!,
    sequentialIds(),
  );

describe('revize 2026-12-24 RD-81: krov jede se svým domem', () => {
  const m = model('stresni-okna');
  it.each(WAYS)('RD-81: %s celého domu krov nezamkne ani nezdvojí', (_n, name, params) => {
    const kinds = (x: Model) => count(beams(x), (b) => `${b.role} ${b.generator?.locked}`);
    expect(kinds(run(m, name, params))).toEqual(kinds(m));
  });
});

describe('revize 2026-12-24 RD-82: trám drží umístění, jedou-li hostitelé s ním', () => {
  const m = model('docasne-koty-prvky');
  const places = (x: Model) => count(beams(x), (b) => b.place?.kind ?? 'volný');

  it.each(WAYS)('RD-82: %s celého domu nechá pozednice, pásky a kleštiny navázané', (_n, name, params) => {
    expect(places(m).brace).toBeGreaterThan(0);
    const after = run(m, name, params);
    expect(places(after)).toEqual(places(m));
    // Umístění po přepočtu dává stejnou osu jako prostý pohyb trámu.
    for (const b of beams(run(unplaced(m), name, params))) {
      const got = after.elements[b.id] as Beam;
      for (const end of ['start', 'end'] as const)
        for (const k of ['x', 'y', 'z'] as const) expect(got[end][k]).toBeCloseTo(b[end][k], 0);
    }
  });

  it('RD-82: samotný posunutý trám umístění dál ztratí (ruční úprava)', () => {
    const id = beams(m).find((b) => b.place)?.id ?? '';
    const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    e.execute('selection.move', { beamIds: [id], vector: vec(100, 0) });
    expect((e.model.elements[id] as Beam).place).toBeUndefined();
  });
});

describe('revize 2026-12-24 RD-83: kopie domu má trámy zakončené na své střeše', () => {
  it.each([
    ['posunutá', 'selection.copy', { vector: vec(60000, 0) }],
    [
      'otočená',
      'selection.transform',
      { ...TURN, rotate: { center: vec(0, 60000), angleDeg: 90 }, copy: true },
    ],
  ])('RD-83: %s kopie má stejně řezů ke střeše, a to k nové', (_n, name, params) => {
    const m = model('tram-v-rezu');
    const cuts = (x: Model) =>
      beams(x).flatMap((b) => [b.startCut, b.endCut].flatMap((c) => (c?.kind === 'roof' ? [c.roofId] : [])));
    const was = cuts(m);
    expect(was.length).toBeGreaterThan(0);
    const after = cuts(run(m, name, params));
    expect(after).toHaveLength(2 * was.length);
    expect(after.filter((id) => !m.elements[id])).toHaveLength(was.length);
  });
});

describe('revize 2026-12-24 RD-87: deska si při pohybu domu bere vazby na své stěny', () => {
  const m = model('vikyr-typ');
  const slabs = (x: Model) => Object.values(x.elements).flatMap((e) => (e.category === 'slab' ? [e] : []));
  const walls = (x: Model) =>
    slabs(x).map((s) => (s.edges ?? []).flatMap((e) => e.link?.wallIds.join() ?? '-').sort());

  it.each(WAYS)('RD-87: %s domu s vikýřem nechá desce tvar i stěny', (_n, name, params) => {
    const after = run(m, name, params);
    expect(walls(after)).toEqual(walls(m));
    const size = (x: Model) => slabs(x).map((s) => Math.round(Math.abs(signedArea(s.outline)) / 1e4));
    expect(size(after)).toEqual(size(m));
  });

  it('RD-87: zrcadlená kopie desky visí na kopiích svých stěn', () => {
    const after = run(m, 'selection.transform', {
      mirror: { a: vec(60000, 0), b: vec(60000, 1000) },
      copy: true,
    });
    const linked = slabs(after)
      .filter((s) => !m.elements[s.id])
      .flatMap((s) => (s.edges ?? []).map((e) => e.link?.wallIds ?? []));
    expect(linked).toHaveLength(4);
    for (const ids of linked) {
      expect(ids).toHaveLength(1);
      expect(m.elements[ids[0] ?? '']).toBeUndefined();
    }
  });
});

describe('revize 2026-12-24 RD-90, RD-91: výměry nezávisí na natočení domu', () => {
  const volumes = (m: Model, like = m) =>
    allWalls(like).map((w) => wallQuantities(m, m.elements[w.id] as Wall, 0).volume.toFixed(2));

  it('RD-90: zrcadlený ukázkový dům má stejné objemy stěn (šum souřadnic nezdvojí stěnu pod střechou)', () => {
    const m = model('dum');
    const after = run(m, 'selection.transform', MIRROR);
    expect(volumes(after, m)).toEqual(volumes(m));
    for (const w of allWalls(after))
      for (const v of [w.path.start.x, w.path.start.y, w.path.end.x, w.path.end.y])
        expect(Math.abs(v * 1e6 - Math.round(v * 1e6))).toBeLessThan(0.01);
  }, 60_000);

  it.each([17, 30, 123.4])(
    'RD-91: dům s vikýřem jde otočit o %s° a okna vikýře zůstanou na místě',
    (angleDeg) => {
      const m = model('vikyr-typ');
      const after = run(m, 'selection.transform', { rotate: { center: vec(1234, 567), angleDeg } });
      const offsets = (x: Model) => Object.values(x.openings).map((o) => Math.round(o.offset));
      expect(offsets(after)).toEqual(offsets(m));
      expect(volumes(after, m)).toEqual(volumes(m));
    },
  );
});

describe('revize 2026-12-24 RD-97: kopie stěny s přerušením pod vikýřem', () => {
  const m = model('vikyr-typ');
  const gap = Object.values(m.openings).find((o) => o.generator?.key?.startsWith('kneeGap'))!;
  const copies: [string, Record<string, unknown>][] = [
    ['wall.copy', { transforms: [{ kind: 'translate', vector: vec(0, -20000) }] }],
    ['selection.transform', { mirror: { a: vec(0, -9000), b: vec(1000, -9000) }, copy: true }],
  ];
  it.each(copies)('RD-97: %s – otvor kopie nepatří vikýři originálu', (name, params) => {
    const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const r = e.execute(name, { wallIds: [gap.hostId], ...params });
    expect(r.ok).toBe(true);
    const gaps = Object.values(e.model.openings).filter((o) => o.generator?.key === gap.generator?.key);
    expect(gaps.map((o) => o.id)).toEqual([gap.id]);
    // Kopie si přerušení nechá jako obyčejný otvor.
    const copied = allWalls(e.model).filter((w) => !m.elements[w.id]);
    expect(copied).toHaveLength(1);
    const own = Object.values(e.model.openings).filter((o) => o.hostId === copied[0]!.id);
    expect(own.map((o) => [o.width, o.generator])).toEqual([[gap.width, undefined]]);
  });
});
