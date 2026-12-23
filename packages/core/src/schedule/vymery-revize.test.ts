// Výměry a filtry výkazů – chyby nalezené revizí 2026-12-24 (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { composeLines } from '../label/compose.ts';
import { labelValues } from '../label/fields.ts';
import { labelTypesOf } from '../label/registry.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { computeSchedule } from './compute.ts';
import type { ScheduleDef } from './types.ts';

const rowsOf = (f: Fixture, source: string, fields: string[], patch: Partial<ScheduleDef> = {}) => {
  const [id] = f.run('schedule.create', { name: 'zkouška', source });
  const def = { ...f.model.schedules[id!]!, groupBy: [], itemize: true, fields, ...patch } as ScheduleDef;
  return computeSchedule(f.model, def)
    .rows.filter((r) => r.kind === 'item')
    .map((r) => r.cells);
};

/** Obrácená střecha 12 × 8 m, tl. 448 mm, vpusť uprostřed, spád 2 %. */
function flat() {
  const f = fixture();
  const [typeId] = f.run('slabType.load', { key: 'flat-inverted' });
  const rect = { a: vec(0, 0), b: vec(12000, 8000) };
  const [id] = f.run('slab.create', { storeyId: f.storeyId, typeId, rect, topOffset: 3000 });
  f.run('drain.place', { slabId: id, points: [vec(6000, 4000)] });
  return { f, id: id! };
}

/** Dvě koupelny 3 × 3 m; WC je jen v první, vana mimo místnosti. */
function baths() {
  const f = fixture();
  const s = f.storeyId;
  const typeId = f.type('Zdivo 300');
  for (const x of [0, 5000])
    f.run('wall.rectangle', { storeyId: s, typeId, a: vec(x, 0), b: vec(x + 3000, 3000) });
  const [r1] = f.run('room.create', { storeyId: s, point: vec(1500, 1500), name: 'Koupelna' });
  const [r2] = f.run('room.create', { storeyId: s, point: vec(6500, 1500), name: 'Koupelna' });
  f.run('item.place', { template: 'wc', storeyId: s, point: vec(1500, 1500) });
  f.run('item.place', { template: 'bathtub', storeyId: s, point: vec(20000, 1500) });
  const only = (id: string) => ({
    filter: { ...f.model.schedules['schedule-walls']!.filter, roomIds: [id] },
  });
  return { f, r1: r1!, r2: r2!, only };
}

describe('základ 8 / výkazy: výměry podle modelu (revize 2026-12-24)', () => {
  it('základ 8 / RV-9: dlaždice: plocha líce rozděleného dveřmi se počítá jednou', () => {
    const f = fixture();
    const w = f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(4000, 3000),
    });
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(2000, 1500) });
    f.run('covering.setZones', { roomId, zones: [{ typeId: 'cov-tiling-300x600', top: 1500 }] });
    // Obklad do 1,5 m po obvodu 14 m = 21 m².
    expect(rowsOf(f, 'tiles', ['area'])[0]!['area']).toBe(21);
    f.run('opening.create', { wallId: w[0], offset: 1000, width: 1000, height: 2100, sill: 0 });
    // Dveře 1 m: − 1,0 × 1,5; ostění dvakrát 0,15 × 1,5 = + 0,45 → 19,95 m².
    expect(rowsOf(f, 'tiles', ['area'])[0]!['area']).toBeCloseTo(19.95, 6);
  });

  it('základ 8 / RV-10: plochá střecha: objem ve výkazu obsahuje spádový klín', () => {
    const { f } = flat();
    // Klín = 0,02 × ∫ max(|x|,|y|) = 0,02 × 4 × (2/3 × 4 × 16 + 4 × (36 − 16) / 2) = 6,613 m³; rovná část 96 × 0,448.
    expect(rowsOf(f, 'slabs', ['volume'])[0]!['volume']).toBeCloseTo(43.008 + 6.613, 2);
  });

  it('základ 8 / RV-11: plochá střecha: nejmenší tloušťka spádové vrstvy z desky platí ve výkazu (tloušťka, skladba)', () => {
    const { f, id } = flat();
    f.run('slab.setDrainage', { slabIds: [id], mode: 'drains', slope: 2, minThickness: 100 });
    const [row] = rowsOf(f, 'slabs', ['thickness', 'composition']);
    // Beton 100 místo 30 v typu: 448 + 70 = 518 mm, v rohu 100 + 0,02 × 6000 = 220 mm.
    expect.soft(row!['thickness']).toBe(518);
    expect.soft(row!['composition']).toContain('Beton prostý 100–220');
  });

  it('základ 8 / RV-13: podlaha: část otvoru pod příčkou se neodečte dvakrát', () => {
    const f = fixture();
    f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(6000, 4000),
    });
    f.line(vec(3000, 0), vec(3000, 4000), { typeId: f.type('Příčka 125') });
    const t = Object.values(f.model.slabTypes).find((x) => x.name === 'Podlaha anhydrit 150')!;
    f.run('slab.create', { storeyId: f.storeyId, typeId: t.id, rect: { a: vec(0, 0), b: vec(6000, 4000) } });
    expect(rowsOf(f, 'slabs', ['area'])[0]!['area']).toBe(23.5);
    f.run('slabOpening.create', { storeyId: f.storeyId, rect: { a: vec(2000, 1000), b: vec(4000, 2000) } });
    const [row] = rowsOf(f, 'slabs', ['netArea', 'volume']);
    // 24 − příčka 0,5 − otvor 2,0 + jejich překryv 0,125 = 21,625 m²; × 0,15 = 3,244 m³.
    expect.soft(row!['netArea']).toBeCloseTo(21.625, 1.9);
    expect.soft(row!['volume']).toBeCloseTo(3.244, 3);
  });

  it('základ 8 / RV-13: strop: část otvoru v místě zateplení stěny se z objemu neodečte dvakrát', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(6000, 0), { typeId: f.type('Obvodová zateplená 465') });
    const t = Object.values(f.model.slabTypes).find((x) => x.name === 'ŽB strop 250')!;
    f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: t.id,
      rect: { a: vec(0, 0), b: vec(6000, 4000) },
      topOffset: 3000,
    });
    const before = Number(rowsOf(f, 'slabs', ['volume'])[0]!['volume']);
    f.run('slabOpening.create', { storeyId: f.storeyId, rect: { a: vec(2000, 0), b: vec(3000, 1000) } });
    const after = Number(rowsOf(f, 'slabs', ['volume'])[0]!['volume']);
    // Zateplení (0,15 m) desku v otvoru už uřízlo: ubude 1,0 × 0,85 × 0,26 = 0,221 m³.
    expect(before - after).toBeCloseTo(0.221, 2);
  });

  it('základ 8 / RV-13: stěna přes dvě podlaží: strop v okenním otvoru se z objemu neodečte dvakrát', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    f.run('wall.setHeight', {
      wallIds: [w],
      height: { baseOffset: 0, top: { kind: 'height', value: 6000 } },
    });
    const t = Object.values(f.model.slabTypes).find((x) => x.name === 'ŽB strop 250')!;
    f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: t.id,
      rect: { a: vec(0, 0), b: vec(6000, 4000) },
      topOffset: 3000,
    });
    // 6 × 0,3 × 6 − strop 6 × 0,3 × 0,26 = 10,332 m³.
    expect(rowsOf(f, 'walls', ['volume'])[0]!['volume']).toBeCloseTo(10.332, 3);
    f.run('opening.create', { wallId: w, offset: 1000, width: 2000, height: 4000, sill: 1000 });
    // Okno 2 × 4 × 0,3 = 2,4, z toho strop 2 × 0,26 × 0,3 = 0,156 už odečtený: 10,332 − 2,244 = 8,088 m³.
    expect(rowsOf(f, 'walls', ['volume'])[0]!['volume']).toBeCloseTo(8.088, 3);
  });

  it('základ 8 / RV-15: výkaz skupin: vyloučený prvek vnořené skupiny se nepočítá ani ve vnější skupině', () => {
    const f = fixture();
    const [a, b, c] = [0, 2000, 4000].map((y) => f.line(vec(0, y), vec(3000, y)));
    const [g] = f.run('group.create', { memberIds: [a, b], name: 'Uvnitř' });
    f.run('group.exclude', { groupId: g, memberIds: [b] });
    f.run('group.create', { memberIds: [g, c], name: 'Vně' });
    const row = rowsOf(f, 'groups', ['name', 'total']).find((r) => r['name'] === 'Vně')!;
    // 3 stěny − 1 vyloučená = 2 ks (výkaz stěn má také 2 řádky).
    expect(rowsOf(f, 'walls', ['length'])).toHaveLength(2);
    expect(row['total']).toBe(2);
  });

  it('základ 8 / RV-14: zařizovací předměty: filtr místnosti rozlišuje místnosti se stejným číslem a názvem', () => {
    const { f, r1, r2, only } = baths();
    f.run('room.update', { roomId: r2, number: f.model.rooms[r1]!.number });
    expect(rowsOf(f, 'sanitary', ['name'], only(r1))).toHaveLength(1);
    expect(rowsOf(f, 'sanitary', ['name'], only(r2))).toHaveLength(0);
  });

  it('základ 8 / RV-14: zařizovací předměty: filtr smazané místnosti neukáže předměty mimo místnosti', () => {
    const { f, r2, only } = baths();
    f.run('room.delete', { roomIds: [r2] });
    expect(rowsOf(f, 'sanitary', ['name'], only(r2))).toHaveLength(0);
  });

  it('základ 8 / RV-12: vrstva prodloužená dolů: výkaz vrstev počítá i prodloužení', () => {
    const f = fixture();
    const brick = f.model.wallTypes[f.type('Zdivo 300')]!.bands[0]!.layers[0]!.materialId;
    const eps = Object.values(f.model.materials).find((m) => /izolace/i.test(m.name))!.id;
    const layers = [
      { materialId: brick, thickness: 300, function: 'core' },
      { materialId: eps, thickness: 100, function: 'insulation', extendBottom: 500 },
    ];
    const [typeId] = f.run('wallType.create', { name: 'S izolací soklu', layers });
    f.line(vec(0, 0), vec(4000, 0), { typeId });
    const row = rowsOf(f, 'wall-layers', ['layerFunction', 'volume']).find(
      (r) => r['layerFunction'] === 'izolace',
    )!;
    // 4 × 0,1 × (3,0 + 0,5) = 1,4 m³.
    expect(row['volume']).toBe(1.4);
  });

  it('základ 8 / RV-16: štítová stěna: otvor nad rovinou střechy plochu ani objem nezmenší', () => {
    const f = fixture();
    const walls = f.run('wall.rectangle', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(10000, 6000),
    });
    const gable = walls.find((id) => f.wall(id).path.start.x === f.wall(id).path.end.x)!;
    const top = { kind: 'height', value: 6000 };
    f.run('wall.setHeight', { wallIds: walls, height: { baseOffset: 0, top } });
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      rect: { a: vec(-300, -300), b: vec(10300, 6300) },
      shape: 'gable',
      slope: 40,
      refOffset: 3000,
    });
    f.run('wall.attachRoof', { wallIds: [gable], roofId });
    const row = () => rowsOf(f, 'walls', ['height', 'netArea', 'volume']).find((r) => r['height'] !== 6)!;
    const before = row();
    // U okapu je stěna vysoká asi 3 m, otvor je 4,5–5,5 m nad podlahou, tedy celý mimo stěnu.
    f.run('opening.create', { wallId: gable, offset: 100, width: 1000, height: 1000, sill: 4500 });
    expect(row()).toEqual(before);
  });

  it('základ 8 / RV-18: zaokrouhlení: stěna 1005 mm má délku 1,01 m', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(1005, 0));
    expect(rowsOf(f, 'walls', ['length'])[0]!['length']).toBe(1.01);
  });

  it('základ 8 / RV-17: popiska: podmínka „Délka je 3,33“ platí pro délku, kterou popiska ukazuje jako 3,33', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(3333, 0));
    const [id] = f.run('labelType.create', {
      target: 'wall',
      rows: ['{Délka}', { text: 'typový díl', when: { field: 'Délka', op: 'is', value: 3.33 } }],
    });
    const lines = composeLines(labelTypesOf(f.model.display)[id!]!, labelValues(f.model, 'wall', w)!);
    expect(lines.map((l) => l.text)).toEqual(['3,33', 'typový díl']);
  });

  it('základ 8 / RV-11: popis skladby: vrstva a celková tloušťka desky s vlastní nejmenší tloušťkou spádové vrstvy', () => {
    const f = fixture();
    const [typeId] = f.run('slabType.load', { key: 'flat-inverted' });
    const rect = { a: vec(0, 0), b: vec(12000, 8000) };
    const [slabId] = f.run('slab.create', { storeyId: f.storeyId, typeId, rect, topOffset: 3000 });
    f.run('drain.place', { slabId, points: [vec(6000, 4000)] });
    f.run('slab.setDrainage', { slabIds: [slabId], mode: 'drains', slope: 2, minThickness: 100 });
    const [sectionId] = f.run('section.create', { start: vec(6000, -2000), end: vec(6000, 10000) });
    f.run('compositionTag.create', { sectionId, elementId: slabId, at: vec(6000, 2900), title: true });
    const q = f.editor.query('compositionTag.list', {});
    const lines = q.ok ? (q.data as { lines: string[] }[])[0]!.lines : [];
    // Beton 100 mm u vpusti, 100 + 0,02 × 6000 = 220 mm v rohu.
    expect(lines.find((l) => l.startsWith('Beton prostý'))).toBe('Beton prostý tl. 100–220 mm');
    // Celková tloušťka v nadpisu = 448 + 70 mm jako ve výkazu desek.
    expect(lines[0]).toContain('518 mm');
  });
});
