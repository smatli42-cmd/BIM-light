// Nález ze skutečného projektu (vydání 5, bod 6e): čelo vikýře má zdivo pod pozednicí a izolaci s obkladem vytažené
// o 232 mm výš. Pohled na fasádu počítal stěnu jen do koruny zdiva: byla na ní čára a nad ní koukal konec pozednice. Ve 3D je
// obojí zakryté. Míry jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';

const P = 'nálezy z praxe 1. 1. 2027 / 6e';
const TOP = 2470;
const UP = 232;
const TYPE = 'Obvodová zateplená 465';

/** Čelo 6 m (venku y = −465, líc uvnitř y = 0), na jeho zdivu trám; `look` = pozorovatel stojí venku / uvnitř / z boku. */
function view(look: 'venku' | 'uvnitř' | 'bok', up = UP) {
  const f = fixture();
  const src = f.model.wallTypes[f.type(TYPE)];
  const [typeId] = f.run('wallType.duplicate', { typeId: src?.id, name: 'Čelo' }) as [Id];
  src?.bands[0]?.layers.forEach((l, layerIndex) => {
    if (up && ['insulation', 'finish'].includes(l.function) && layerIndex !== inner(src.bands[0]!.layers))
      f.run('wallType.updateLayer', { typeId, layerIndex, extendTop: up });
  });
  const front = f.line(vec(6000, 0), vec(0, 0), {
    typeId,
    height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: TOP } },
  });
  const [beam] = f.run('beam.create', {
    ...{
      storeyId: f.storeyId,
      vAlign: 'bottom',
      start: { x: 500, y: -150, z: TOP },
      end: { x: 5500, y: -150, z: TOP },
    },
  }) as [Id];
  const at = { venku: [-3000, 1], uvnitř: [3000, -1] } as const;
  const points =
    look === 'bok'
      ? [vec(-2000, 2000), vec(-2000, -2000)]
      : at[look][1] > 0
        ? [vec(-1000, at[look][0]), vec(7000, at[look][0])]
        : [vec(7000, at[look][0]), vec(-1000, at[look][0])];
  const [id] = f.run('section.create', { kind: 'elevation', points });
  const lines = drawSection(f.model, id!).primitives.flatMap((p) =>
    p.kind === 'line' ? [{ id: p.source.elementId, role: p.source.role, points: p.points }] : [],
  );
  return { f, lines, front, beam };
}
/** Pořadí vnitřní omítky (končí na koruně zdiva). */
const inner = (layers: readonly { function: string }[]) => {
  const core = layers.findIndex((l) => l.function === 'core');
  const ins = layers.findIndex((l) => l.function === 'insulation');
  return ins > core ? 0 : layers.length - 1;
};
type Line = { id?: Id | undefined; points: readonly Vec2[] };
const level = (z: number) => (l: Line) => l.points.every((p) => Math.abs(p.y - z) < 1);
const of = (lines: readonly Line[], id: Id) => lines.filter((l) => l.id === id);

describe(`${P}: pohled zakryje vrstvami nad korunou zdiva totéž co 3D`, () => {
  it('bez vytažených vrstev je trám na koruně vidět (kontrola ukázky)', () => {
    const { lines, beam, front } = view('venku', 0);
    expect(of(lines, beam).length).toBeGreaterThan(0);
    expect(of(lines, front).some(level(TOP))).toBe(true);
  });

  it('z fasády: obrys stěny sahá po vršek obkladu, na koruně zdiva není čára a trám není vidět', () => {
    const { lines, beam, front } = view('venku');
    expect(of(lines, beam)).toEqual([]);
    expect(of(lines, front).some(level(TOP + UP))).toBe(true);
    // Zbude jen konec vnitřní omítky zahnuté přes volné čelo stěny (15 mm), stejně jako ve 3D.
    const left = of(lines, front).filter(level(TOP));
    for (const l of left) expect(Math.abs(l.points[0]!.x - l.points[1]!.x)).toBeLessThan(20);
  });

  it('zevnitř: trám před izolací zůstane vidět a na koruně zdiva je hrana', () => {
    const { lines, beam, front } = view('uvnitř');
    expect(of(lines, beam).length).toBeGreaterThan(0);
    expect(of(lines, front).some(level(TOP))).toBe(true);
    expect(of(lines, front).some(level(TOP + UP))).toBe(true);
  });

  it('z boku: nad korunou je široká jen izolace s obkladem, ne celá stěna', () => {
    const { lines, front } = view('bok');
    const span = (z: number) => {
      const us = of(lines, front)
        .filter(level(z))
        .flatMap((l) => l.points.map((p) => p.x));
      return Math.max(...us) - Math.min(...us);
    };
    expect(span(TOP + UP)).toBeGreaterThan(100);
    expect(span(TOP + UP)).toBeLessThan(250);
    expect(span(0)).toBeCloseTo(465, 0);
  });
});
