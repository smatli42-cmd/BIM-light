// Nálezy revize 2026-12-24 u oken a otvorů (docs/revize/2026-12-24-vykresy-stavba.md).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { openingCuts3d } from '../reveal/solid.ts';
import { fixture } from '../testing/fixture.ts';
import { wallAt } from '../testing/junction.ts';
import { wallSection } from '../wall/queries.ts';
import { handOf } from './describe.ts';
import { fillPlace } from './place.ts';
import { sillOutlines } from './sill.ts';
import { allTags, roofTags } from './tags.ts';

describe('RV-47', () => {
  const setup = (reveal: boolean) => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(6000, 0), {
      typeId: f.type('Obvodová zateplená 465'),
      thicknessStart: 600,
      thicknessEnd: 450,
    });
    const [o, t] = f.run('window.place', { wallId: a, template: 'okno-1k', openSide: 'ref', offset: 2500 });
    if (reveal)
      f.run('windowType.update', {
        typeId: t,
        reveals: { exterior: { kind: 'rebate', width: 50, depth: 100 } },
      });
    return { f, a, o: f.model.openings[o!]! };
  };

  it('revize 12-24 RV-47: lichoběžníková stěna: okno se zalomeným ostěním přeruší v půdorysu i vnější izolaci', () => {
    const { f } = setup(true);
    // Střed okna x = 2950; stěna tu má tloušťku ~526, bod 560 leží mimo ni.
    expect.soft(wallAt(f, vec(2950, 560))).toBe('');
    expect.soft(wallAt(f, vec(2950, 480))).toBe('');
  });

  it('revize 12-24 RV-47: lichoběžníková stěna: přetažení zateplení ve 3D a řezu sahá na celou izolaci (150 mm)', () => {
    const { f, a, o } = setup(false);
    const ins = wallSection(f.model, f.wall(a), undefined, 2950 / 6000).layers[2]!;
    const cuts = openingCuts3d(f.model, o, f.wall(a));
    const xs = (i: number) => cuts.cutters(i)[0]!.footprint.map((q) => q.x);
    // Díra v izolaci je užší o 30 mm na každé straně, pás v ostění začíná na její vnitřní hranici.
    expect(Math.min(...xs(2)) - Math.min(...xs(1))).toBeCloseTo(30, 6);
    const strip = cuts.fillers.find((x) => x.reveal === 'insulation')!;
    const ys = strip.mesh.filter((_, i) => i % 3 === 1);
    expect(Math.max(...ys)).toBeCloseTo(Math.min(ins.from, ins.to), 0);
  });
});

describe('RV-50', () => {
  it('revize 12-24 RV-50: zrcadlení dveří ve stěně obrátí levé na pravé (stejně jako zrcadlení celé stěny)', () => {
    const setup = () => {
      const f = fixture();
      const a = f.line(vec(0, 0), vec(6000, 0));
      const [o] = f.run('window.place', { wallId: a, template: 'dvere-1k', offset: 1000 });
      return { f, a, o: o! };
    };
    const hand = (f: ReturnType<typeof fixture>, id: string) => {
      const x = f.model.openings[id]!;
      return `${handOf(f.model.windowTypes[x.fill!.typeId]!, x.fill!)}`;
    };
    const { f, o } = setup();
    const before = hand(f, o);
    f.run('opening.mirror', { openingIds: [o], a: vec(3000, -1000), b: vec(3000, 1000) });
    expect(hand(f, o)).toBe(before === 'L' ? 'P' : 'L');
  });
});

describe('RV-52', () => {
  it('revize 12-24 RV-52: kopie okna nedostane označení, které už má střešní okno', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(8000, 0));
    const [o] = f.run('window.place', { wallId: a, template: 'okno-1k', offset: 1000 });
    f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: Object.keys(f.model.roofTypes)[0],
      rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
      shape: 'gable',
      slope: 45,
      refOffset: 3000,
    });
    f.run('roofWindow.place', { point: vec(5000, 2000), template: 'stresni-kyvne-78x118' });
    f.run('opening.copy', { openingIds: [o], vectors: [vec(3000, 0)] });
    const tags = [...allTags(f.model).values(), ...roofTags(f.model).values()];
    expect(new Set(tags).size, tags.join()).toBe(tags.length);
  });
});

describe('RV-53', () => {
  it('revize 12-24 RV-53: přečíslování podle polohy jde zleva doprava i ve stěně kreslené zprava doleva a ve svislé stěně', () => {
    const f = fixture();
    const a = f.line(vec(8000, 0), vec(0, 0));
    const place = (offset: number) => f.run('window.place', { wallId: a, template: 'okno-1k', offset })[0]!;
    const right = place(1000); // x ≈ 6–7 m
    const left = place(6000); // x ≈ 1–2 m
    f.run('opening.renumberTags', { kind: 'window', order: 'position' });
    const tag = (id: string) => f.model.openings[id]!.fill!.tag;
    expect([tag(left), tag(right)]).toEqual(['O01', 'O02']);
  });
});

describe('RV-54', () => {
  const sills = (baseOffset: number, sill: number) => {
    const f = fixture();
    const height = { baseStoreyId: f.storeyId, baseOffset, top: { kind: 'height', value: 3000 } };
    const a = f.line(vec(0, 0), vec(6000, 0), { height });
    const [o] = f.run('window.place', { wallId: a, template: 'okno-1k', offset: 1000, sill });
    return sillOutlines(fillPlace(f.model, f.model.openings[o!]!)!).length;
  };

  it('revize 12-24 RV-54: parapety okna závisí na výšce nad podlahou, ne na spodku stěny', () => {
    expect.soft(sills(0, 900)).toBe(2);
    expect.soft(sills(900, 900), 'stěna od +900, okno na jejím spodku').toBe(2);
    expect.soft(sills(0, 0)).toBe(0);
    expect.soft(sills(-300, 0), 'stěna od −300, okno až k podlaze').toBe(0);
  });
});

describe('RV-56', () => {
  it('revize 12-24 RV-56: okno nejde přepnout na niku tak, že zmizí z výpisu, ale výplň zůstane uložená', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(6000, 0));
    const [o] = f.run('window.place', { wallId: w, template: 'okno-1k', offset: 2500 });
    f.editor.execute('opening.update', { openingIds: [o], kind: 'niche' });
    const x = f.model.openings[o!]!;
    expect(x.kind === 'niche' && !!x.fill).toBe(false);
  });
});

describe('RV-50 společný výběr', () => {
  it('revize 12-24 RV-50: zrcadlená kopie dveří přes společný výběr má také opačnou ruku', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(6000, 0));
    const [o] = f.run('window.place', { wallId: a, template: 'dvere-1k', offset: 1000 });
    const mirror = { a: vec(3000, -1000), b: vec(3000, 1000) };
    const created = f.run('selection.transform', { openingIds: [o], mirror, copy: true });
    const copy = f.model.openings[created[0]!]!;
    expect(copy.fill!.mirror).toBe(!f.model.openings[o!]!.fill!.mirror);
    expect(copy.fill!.openSide).toBe(f.model.openings[o!]!.fill!.openSide);
  });
});
