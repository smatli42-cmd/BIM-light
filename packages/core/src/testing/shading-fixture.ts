// Pomůcky testů stínění (window/shading/*.test.ts): stěna podle příkladů z návrhu venkovních žaluzií a jedno okno
// s rámem v líci nosné stěny.
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingReveal } from '../reveal/build.ts';
import type { Section } from '../section/types.ts';
import type { ShadingOptions } from '../window/shading/types.ts';
import { fixture } from './fixture.ts';

type F = ReturnType<typeof fixture>;
export type LayerOf = readonly [
  category: string,
  thickness: number,
  fn: 'core' | 'insulation' | 'finish',
  reveal?: 'stop' | 'wrap',
];

function must<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('v testovací stěně něco chybí');
  return v;
}

/** Skladby z příkladů, vrstvy zevnitř ven. */
export const WALLS = {
  /** Příklad 1: nosná stěna 300, izolace 160, mezera 40, obklad 20. */
  cladding: [
    ['Zdivo', 300, 'core'],
    ['Izolace', 160, 'insulation'],
    ['Ostatní', 40, 'finish', 'stop'],
    ['Dřevo', 20, 'finish', 'wrap'],
  ],
  /** Příklad 3: zateplení 200 a omítka 5. */
  plaster: [
    ['Zdivo', 300, 'core'],
    ['Izolace', 200, 'insulation'],
    ['Omítky', 5, 'finish'],
  ],
  /** Příklad 8: zdivo 440 bez zateplení, omítka 15. */
  bare: [
    ['Zdivo', 440, 'core'],
    ['Omítky', 15, 'finish'],
  ],
} as const satisfies Record<string, readonly LayerOf[]>;

const materialOf = (f: F, category: string) =>
  must(Object.values(f.model.materials).find((m) => m.category === category)).id;

export interface ShadingSetup {
  readonly layers?: readonly LayerOf[];
  readonly width?: number;
  /** Začátek okna od začátku stěny (mm), než dostane šířku. */
  readonly offset?: number;
  readonly height?: number;
  /** Osazení rámu od líce nosné stěny (+ dovnitř). */
  readonly frame?: number;
}

export function shadingSetup(o: ShadingSetup = {}) {
  const f = fixture();
  const missing = ['Zdivo', 'Izolace', 'Ostatní', 'Dřevo', 'Omítky'].filter(
    (c) => !Object.values(f.model.materials).some((m) => m.category === c),
  );
  for (const category of missing)
    f.run('material.create', {
      name: `Zkouška ${category}`,
      category,
      color: '#c0c0c0',
      hatchId: must(Object.keys(f.model.display.hatches ?? {})[0]),
    });
  const [typeId] = f.run('wallType.create', {
    name: 'Zkouška stínění',
    layers: (o.layers ?? WALLS.cladding).map(([category, thickness, fn, reveal]) => ({
      materialId: materialOf(f, category),
      thickness,
      function: fn,
      ...(reveal ? { reveal } : {}),
    })),
  });
  const path = { kind: 'line', start: vec(0, 0), end: vec(8000, 0) };
  const w = must(f.run('wall.create', { storeyId: f.storeyId, typeId, path })[0]);
  const [id, t] = f.run('window.place', {
    wallId: w,
    template: 'okno-1k',
    offset: o.offset ?? 2500,
    sill: 100,
  });
  const size = { width: o.width ?? 1500, height: o.height ?? 1500 };
  f.run('windowType.update', {
    typeId: t,
    ...size,
    placement: { ref: 'core', offset: o.frame ?? 0 },
    sills: { inner: { on: false }, outer: { on: false } },
  });
  const op = () => must(f.model.openings[must(id)]);
  const wall = () => f.wall(w);
  const outer = must(o.layers ?? WALLS.cladding).at(-1);
  // Vnější líc je u poslední vrstvy skladby.
  const reveal = (m: Model = f.model) => must(openingReveal(m, op(), wall()));
  if (Math.abs(reveal().range((o.layers ?? WALLS.cladding).length - 1)[1] - must(outer)[1]) > 1e-6)
    f.run('opening.flipFill', { openingIds: [id], side: true });
  return {
    ...{ f, w, id: must(id), t: must(t), op, wall },
    reveal,
    shade: (shading: ShadingOptions | null) =>
      void f.run('window.setShading', { openingIds: [must(id)], shading }),
    box: () => must(reveal().shading),
  };
}

/** Svislý řez středem okna kolmo ke stěně. */
export const acrossWindow = (s: ReturnType<typeof shadingSetup>, x = s.op().offset + s.op().width / 2) =>
  ({ kind: 'section', points: [vec(x, -2000), vec(x, 2000)], depth: null }) as unknown as Section;
