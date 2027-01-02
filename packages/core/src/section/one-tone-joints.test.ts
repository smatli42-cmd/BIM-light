// Spáry v šedém řezu Studie (zkouška na modelu z praxe 2. 1. 2027): zeď s pozednicí ve skladbě střechy a obvodová zeď
// na stropní desce s podlahou. Rozhoduje výplň po obou stranách, ne pořadí prvků, strana domu ani etapa.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import {
  innerLines,
  mirrored,
  missingLines,
  onLine,
  reversed,
  toneDrawing,
  type ToneDrawing,
} from '../testing/one-tone-fixture.ts';

const P = 'přání uživatele 2027-01-02 / spáry v šedém řezu';

type Key = 'A' | 'B' | 'C' | 'D' | 'P';
interface Options {
  readonly mirror?: boolean;
  /** Pořadí zakládání: zdi, deska, podlaha. */
  readonly order?: readonly ('zdi' | 'deska' | 'podlaha')[];
  /** O kolik je podlaha zatažená pod zeď. */
  readonly under?: number;
  readonly status?: Partial<Record<Key, Status>>;
  readonly inner?: boolean;
  readonly window?: boolean;
}

/**
 * Dům hluboký 5 m: obvodové zdi A a B (465) na desce D, jejíž okraj ustupuje 150 za vnější líc, podlaha P mezi vnitřními
 * líci, případně vnitřní zeď C na desce. Řez má vodorovnou osu s počátkem v ose zrcadlení.
 */
function house(o: Options = {}) {
  const f = fixture();
  const Y = (y: number) => (o.mirror ? -y : y);
  const ids: Partial<Record<Key, Id>> = {};
  const height = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 2600 } };
  const wall = (key: Key, y: number, out: 1 | -1, type: string) => {
    const [x0, x1] = (o.mirror ? -out : out) < 0 ? [0, 6000] : [6000, 0];
    const typeId = f.type(type);
    ids[key] = f.line({ x: x0, y: Y(y) }, { x: x1, y: Y(y) }, { typeId, height });
  };
  const slab = (key: Key, name: string, topOffset: number, y0: number, y1: number) => {
    const typeId = Object.values(f.model.slabTypes).find((t) => t.name.startsWith(name))?.id;
    const [lo, hi] = [Y(y0), Y(y1)].sort((a, b) => a - b);
    const rect = { a: { x: 0, y: lo }, b: { x: 6000, y: hi } };
    ids[key] = f.run('slab.create', { storeyId: f.storeyId, typeId, topOffset, rect })[0]!;
  };
  const steps = {
    zdi: () => {
      wall('A', 0, -1, 'Obvodová zateplená 465');
      wall('B', 5000, 1, 'Obvodová zateplená 465');
      if (o.inner) wall('C', 2500, 1, 'Zdivo 300');
    },
    deska: () => slab('D', 'ŽB strop', 0, 150, 4850),
    podlaha: () => slab('P', 'Podlaha anhydrit', 150, 465 - (o.under ?? 0), 4535 + (o.under ?? 0)),
  };
  for (const k of o.order ?? (['zdi', 'deska', 'podlaha'] as const)) steps[k]();
  if (o.window) {
    const size = { width: 1500, height: 2300, sill: 0 };
    f.run('opening.create', { wallId: ids.A, offset: 2250, ...size });
  }
  const sec = f.run('section.create', { start: { x: 3000, y: -8000 }, end: { x: 3000, y: 8000 } })[0]!;
  const keyOf = (id: Id) => (Object.keys(ids) as Key[]).find((k) => ids[k] === id);
  const elements = Object.fromEntries(
    Object.entries(f.model.elements).map(([id, e]) => {
      const key = keyOf(id);
      return [id, { ...e, status: (key && o.status?.[key]) ?? e.status }];
    }),
  );
  return { m: { ...f.model, elements } as Model, sec, ids };
}

/** Kresba posunutá tak, že osa zrcadlení (y = 0) je na x = 0. */
function drawn(o: Options = {}, style = 'Studie'): ToneDrawing {
  const { m, sec } = house(o);
  const d = toneDrawing(m, sec, style);
  const to = (q: { x: number; y: number }) => ({ x: q.x - 8000, y: q.y });
  return {
    fills: d.fills.map((x) => ({ ...x, ring: x.ring.map(to) })),
    lines: d.lines.map((l) => ({ ...l, a: to(l.a), b: to(l.b) })),
  };
}

/** Pravidlo zadání: spára zeď × deska není, podlaha má svislou hranu v líci a spodní čáru jen mezi líci. */
function checkJoint(d: ToneDrawing) {
  for (const x of [300, 440, 4560, 4700]) expect(onLine(d, { x, y: 0 }), `spára zdi v ${x}`).toBe(false);
  for (const x of [465, 4535]) expect(onLine(d, { x, y: 75 }), `konec podlahy v ${x}`).toBe(true);
  for (const x of [470, 1000, 4530]) expect(onLine(d, { x, y: 0 }), `podlaha × deska v ${x}`).toBe(true);
  // Obrys celku: spodek zdi přesahující desku a okraj desky.
  for (const q of [
    { x: 80, y: 0 },
    { x: 4920, y: 0 },
    { x: 150, y: -100 },
    { x: 4850, y: -100 },
  ])
    expect(onLine(d, q)).toBe(true);
}

const PHASES: readonly Partial<Record<Key, Status>>[] = [
  {},
  { D: 'existing', B: 'existing' },
  { P: 'existing', B: 'existing' },
  { D: 'existing' },
];

describe(`${P} – zeď na desce s podlahou`, () => {
  it(`${P}: oba konce řezu stejně, i když je jedna zeď jiné etapy`, () => {
    for (const status of PHASES) checkJoint(drawn({ status }));
  });

  it(`${P}: podlaha zatažená pod zeď končí v jejím líci`, () => {
    checkJoint(drawn({ under: 30 }));
    checkJoint(drawn({ under: 300 }));
  });

  it(`${P}: zrcadlený dům dá zrcadlenou kresbu a pořadí prvků nic nemění`, () => {
    for (const status of PHASES)
      for (const under of [0, 30]) {
        const d = drawn({ status, under });
        const other = [
          mirrored(drawn({ status, under, mirror: true })),
          drawn({ status, under, order: ['deska', 'podlaha', 'zdi'] }),
          drawn({ status, under, order: ['podlaha', 'zdi', 'deska'] }),
        ];
        for (const e of other) expect([missingLines(d, e), missingLines(e, d)]).toEqual([[], []]);
      }
  });

  it(`${P}: vnitřní zeď uprostřed desky nemá spáru, podlaha končí u obou jejích líců`, () => {
    for (const under of [0, 30]) {
      const { m, sec, ids } = house({ inner: true, under });
      const d = toneDrawing(m, sec, 'Studie');
      const xs = d.fills.filter((x) => x.id === ids.C).flatMap((x) => x.ring.map((q) => q.x));
      const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
      expect(hi - lo).toBeCloseTo(300);
      expect(onLine(d, { x: (lo + hi) / 2, y: 0 })).toBe(false);
      for (const x of [lo, hi]) expect(onLine(d, { x, y: 75 })).toBe(true);
      for (const x of [lo - 50, hi + 50]) expect(onLine(d, { x, y: 0 })).toBe(true);
    }
  });

  it(`${P}: okno až k podlaze – deska má horní hranu, druhý konec beze změny`, () => {
    const d = drawn({ window: true });
    expect(onLine(d, { x: 4700, y: 0 })).toBe(false);
    for (const q of [
      { x: 465, y: 75 },
      { x: 4535, y: 75 },
      { x: 300, y: 0 },
    ])
      expect(onLine(d, q)).toBe(true);
  });

  it(`${P}: jiná barva výplně je jiná plocha, spára zůstane`, () => {
    const { m, sec, ids } = house();
    const wall = { ...m.elements[ids.A!]!, graphicOverride: { fillColor: '#aa3311' } };
    const d = toneDrawing(
      { ...m, elements: { ...m.elements, [ids.A!]: wall } as Model['elements'] },
      sec,
      'Studie',
    );
    expect([onLine(d, { x: 8300, y: 0 }), onLine(d, { x: 12700, y: 0 })]).toEqual([true, false]);
  });
});

/**
 * Čelo vikýře nepřipojené ke střeše: izolace o 60 výš než nosná část, na ní pozednice a na ní vaznice. Obrys
 * pozednice tak není uzavřený a pokračuje jedním tahem do vršku zdi. */
function plateFront() {
  const m = buildSample(findSample('okap-vikyre')!, sequentialIds());
  const front = Object.values(m.elements).find(
    (e) =>
      e.category === 'wall' &&
      m.wallTypes[e.typeId]!.name.startsWith('Rámová') &&
      [e.path.start, e.path.end].every((q) => q.y === 0 && q.x < 6000),
  )!;
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
  const run = (name: string, params: unknown) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(r.error.message);
    return r.created;
  };
  const height = { baseOffset: 0, top: { kind: 'height', value: 2760 } };
  run('wall.setHeight', { wallIds: [front.id], height, detachRoof: true });
  const [plate] = run('beam.onWall', { wallIds: [front.id], align: 'center' });
  const beam = ed.model.elements[plate!]!;
  if (beam.category !== 'beam') throw new Error('pozednice není trám');
  const big = Object.values(ed.model.beamTypes).find((t) => t.name === '180/240 C24')!;
  const up = (q: typeof beam.start) => ({ ...q, z: q.z + 140 });
  const [rider] = run('beam.create', {
    ...{ storeyId: beam.storeyId, typeId: big.id, role: 'purlin', vAlign: 'bottom' },
    ...{ start: up(beam.start), end: up(beam.end) },
  });
  const typeId = front.category === 'wall' ? front.typeId : '';
  const type = ed.model.wallTypes[typeId]!;
  const bands = type.bands.map((b) => ({
    ...b,
    layers: b.layers.map((l) => (l.thickness === 60 || l.thickness === 10 ? { ...l, extendTop: 60 } : l)),
  }));
  // Pozednice má pero jako zeď, vaznice jiné.
  const pen = (id: Id, cutPen: number) => ({
    [id]: { ...ed.model.elements[id]!, graphicOverride: { cutPen } },
  });
  const elements = { ...ed.model.elements, ...pen(plate!, 6), ...pen(rider!, 4) };
  const model = { ...ed.model, elements, wallTypes: { ...ed.model.wallTypes, [typeId]: { ...type, bands } } };
  const sec = Object.values(model.sections).find((s) => s.name === 'Řez okapem podle střechy')!;
  return { m: model, sec: sec.id, plate: plate!, rider: rider! };
}

/**
 * Čelo 440 = izolace 140 + zdivo 300 nepřipojené ke střeše 3°: zdivo končí pod pozednicí 160 × 140 (110 od izolace, 30 od
 * vnitřního líce), izolace (povrch, kontaktní zateplení) jde o 150 výš do skladby střechy, jejíž izolace leží na zdivu, a zahýbá za volný konec zdi.
 */
function loweredMasonry() {
  const TOP = 2470;
  const f = fixture();
  const source = f.type('Obvodová zateplená 465');
  const [typeId] = f.run('wallType.duplicate', { typeId: source, name: 'Čelo 440' }) as [Id];
  const height = { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: TOP } };
  const front = f.line({ x: 6000, y: 0 }, { x: 0, y: 0 }, { typeId, height });
  const roofType = Object.values(f.model.roofTypes).find(
    (t) => t.name === 'Šikmá střecha, pálená krytina',
  )?.id;
  f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: roofType, shape: 'shed', slope: 3, refOffset: TOP + 40, overhang: 0 },
    rect: { a: { x: -500, y: -1000 }, b: { x: 6500, y: 4000 } },
  });
  // Izolace střechy leží přímo na koruně zdiva a obtéká pozednici.
  const ceiling = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'ceiling')!;
  const thickness = f.model.compositions[ceiling.compositionId]!.layers.reduce((t, l) => t + l.thickness, 0);
  f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: ceiling.id, topOffset: TOP + thickness },
    rect: { a: { x: 0, y: -300 }, b: { x: 6000, y: 1000 } },
  });
  const [plate] = f.run('beam.onWall', { wallIds: [front], align: 'center' }) as [Id];
  const [sec] = f.run('section.create', { start: { x: 3000, y: -3000 }, end: { x: 3000, y: 3000 } }) as [Id];
  const type = f.model.wallTypes[typeId]!;
  const bands = type.bands.map((b) => ({
    ...b,
    layers: b.layers.flatMap((l) => {
      if (l.function === 'core') return [{ ...l, thickness: 300 }];
      return l.function === 'insulation'
        ? [{ ...l, thickness: 140, extendTop: 150, function: 'finish' as const }]
        : [];
    }),
  }));
  const beam = f.model.elements[plate]!;
  if (beam.category !== 'beam') throw new Error('pozednice není trám');
  // Střed pozednice 190 od izolace, tedy 110 od vnitřního líce zdi.
  const at = (q: typeof beam.start) => ({ ...q, y: -110, z: TOP });
  const size = { ...f.model.beamTypes[beam.typeId]!, width: 160, height: 140 };
  const m: Model = {
    ...f.model,
    wallTypes: { ...f.model.wallTypes, [typeId]: { ...type, bands } },
    beamTypes: { ...f.model.beamTypes, [beam.typeId]: size },
    elements: { ...f.model.elements, [plate]: { ...beam, start: at(beam.start), end: at(beam.end) } },
  };
  return { m, sec, plate, top: TOP };
}

describe(`${P} – pozednice ve střeše`, () => {
  it(`${P}: pod pozednicí nezůstane kousek spáry, obrys pozednice ano`, () => {
    const { m, sec, plate, rider } = plateFront();
    for (const model of [m, reversed(m)]) {
      const d = toneDrawing(model, sec, 'Studie');
      const solid = d.fills.filter((f) => f.id !== plate && f.id !== rider).map((f) => f.id);
      expect(innerLines(d, solid)).toEqual([]);
      const ring = d.fills.filter((f) => f.id === plate).flatMap((f) => f.ring);
      const [xs, ys] = [ring.map((q) => q.x), ring.map((q) => q.y)];
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
      for (const q of [
        { x, y: y0 },
        { x, y: y1 },
        { x: x0, y },
        { x: x1, y },
      ])
        expect(onLine(d, q)).toBe(true);
    }
  });

  it(`${P}: zdivo snížené pod pozednici nemá ve střeše svou korunu, pozednice má obrys celý`, () => {
    const { m, sec, plate, top } = loweredMasonry();
    const d = toneDrawing(m, sec, 'Studie');
    const ring = d.fills.filter((f) => f.id === plate).flatMap((f) => f.ring);
    const [x0, x1] = [Math.min(...ring.map((q) => q.x)), Math.max(...ring.map((q) => q.x))];
    expect([x1 - x0, Math.min(...ring.map((q) => q.y))]).toEqual([160, top]);
    const solid = d.fills.filter((f) => f.id !== plate).map((f) => f.id);
    expect(innerLines(d, solid)).toEqual([]);
    for (const q of [
      { x: x0, y: top + 70 },
      { x: x1, y: top + 70 },
      { x: (x0 + x1) / 2, y: top },
      { x: (x0 + x1) / 2, y: top + 140 },
    ])
      expect(onLine(d, q)).toBe(true);
    // V Projektu koruna zdiva zůstane.
    expect(toneDrawing(m, sec, 'Projekt').lines.some((l) => l.role === 'hrana tvaru')).toBe(true);
  });

  it(`${P}: pořadí prvků nemění řez domu ani vikýře`, () => {
    for (const key of ['okap-vikyre', 'dum', 'atika']) {
      const m = buildSample(findSample(key)!, sequentialIds());
      const sec = Object.values(m.sections).find((s) => s.kind !== 'elevation')!;
      const [a, b] = [m, reversed(m)].map((x) => toneDrawing(x, sec.id, 'Studie')) as [
        ToneDrawing,
        ToneDrawing,
      ];
      expect([missingLines(a, b), missingLines(b, a)]).toEqual([[], []]);
    }
  });
});
