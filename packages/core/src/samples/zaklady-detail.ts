// Detail A – pata obvodové stěny 1 : 20 (docs/maketa-zaklady.md R1): řez východní stěnou, zemina a okapový chodník,
// kóty, výšky a popisy. Zemina, zásyp a chodník jsou 2D kresba řezu, konstrukce model. Vymyšlená data, jen příkazy.
import { textBox } from '../drafting/text.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { W } from './loft-house-plan.ts';
import type { SampleContext } from './types.ts';

/** Kde řez vede (y) a jak daleko začíná před vnitřním lícem stěny. */
const CUT_Y = 2100;
const FROM = 1500;
const TO = 1300;
const SCALE = 20;
/** Volné místo kolem textu v zemině (mm modelu). */
const PAD = 15;
/** Bod detailu: x od vnitřního líce omítky (ven záporně), z od ±0,000. */
const at = (x: number, z: number): Vec2 => ({ x: x + FROM, y: z });
const GROUND = -300;
const ground = (x: number) => GROUND + (x + 465) * 0.02;

type Points = readonly (readonly [number, number])[];
const poly = (pts: Points) => ({
  points: pts.map(([x, z]) => at(x, z)),
  bulges: pts.map(() => 0),
  closed: true,
});

/** Popis na poličce: hrot, začátek poličky, text nad ní a druhý řádek pod ní. */
type Note = readonly [readonly [number, number], readonly [number, number], string, string?];

function noteShapes([tip, [x, z], text, below]: Note) {
  const height = 2.5;
  const elbow = at(x, z);
  const label = { kind: 'label' as const, tip: at(...tip), elbow, text, height, marker: 'dot' as const };
  if (!below) return [label];
  const left = x < tip[0];
  const align = left ? ('right' as const) : ('left' as const);
  const second = { kind: 'text' as const, at: at(x + (left ? -12 : 12), z - 62), text: below, height, align };
  return [label, second];
}

/** Ostrůvky šrafy zeminy pod texty (šrafa by je rušila); za krajem řezu už šrafa není. */
const clearings = (rows: readonly Note[]): Points[] =>
  rows.flatMap(noteShapes).map((shape) => {
    const box = textBox(shape, SCALE);
    const [a, c] = [box[0] as Vec2, box[2] as Vec2];
    const x = (v: number) => Math.min(v - FROM, TO - 1);
    const [x0, x1] = [x(a.x - PAD), x(c.x + PAD)];
    return [
      [x0, a.y - PAD],
      [x1, a.y - PAD],
      [x1, c.y + PAD],
      [x0, c.y + PAD],
    ];
  });

/** Popisy v rostlém terénu vpravo dole a popisy ostatní. */
const BURIED: readonly Note[] = [
  [[-80, -680], [560, -640], 'ztracené bednění 300, 2 × 250', 'zálivka C16/20, výztuž podle statika'],
  [[60, -1080], [560, -960], 'základový pas 600 × 500', 'prostý beton C16/20 – XC2'],
  [[-150, -1235], [560, -1440], 'zemnicí pásek FeZn 30 × 4'],
];
const NOTES: readonly Note[] = [
  ...BURIED,
  [[-400, 480], [-640, 560], 'zateplení EPS 150', 'přesahuje sokl o 26'],
  [[-317, -30], [-640, 310], 'hydroizolace vytažená', 'na sokl'],
  [[-380, -120], [-640, 50], 'sokl XPS 120', 'dolů až na pas'],
  [[-760, -380], [-1000, -165], 'okapový chodník'],
];

class Detail {
  constructor(
    private readonly c: SampleContext,
    readonly sectionId: Id,
  ) {}

  draw(shape: Record<string, unknown>, props: Record<string, unknown> = {}): Id {
    return this.c.run('draft.create', { sectionId: this.sectionId, shape, ...props })[0] ?? '';
  }

  hatch(hatchId: string, pts: Points, outline = false, holes: readonly Points[] = []): void {
    const boundary = poly(pts);
    this.draw(
      { kind: 'hatch', boundary, holes: holes.map(poly), hatchId, hatchPen: 1, fillColor: null, outline },
      { pen: 2 },
    );
  }

  line(pts: Points, props: Record<string, unknown>): Id {
    return this.draw(
      { kind: 'polyline', path: { ...poly(pts), bulges: pts.slice(1).map(() => 0), closed: false } },
      props,
    );
  }

  note(n: Note): void {
    for (const shape of noteShapes(n)) this.draw(shape);
  }

  dim(a: readonly [number, number], b: readonly [number, number], line: readonly [number, number]): void {
    const points = [at(...a), at(...b)];
    this.c.run('draft.dimension', { sectionId: this.sectionId, dim: 'linear', points, at: at(...line) });
  }

  /** Výšková kóta vázaná na vrchol 2D čáry. */
  level(x: number, z: number, to: number, side: 'left' | 'right' = 'right'): void {
    const draftId = this.line(
      [
        [to, z],
        [x, z],
      ],
      { pen: 2 },
    );
    const ref = { kind: 'draft', draftId, vertex: 1 };
    this.c.run('levelDim.create', { sectionId: this.sectionId, ref, at: at(x, z).x, marker: 'arrow', side });
  }
}

/** Rostlý terén, zásyp výkopu, okapový chodník a čára upraveného terénu. */
function soil(d: Detail): void {
  const [out, pit] = [-FROM, -1385];
  const terrain: Points = [
    [out, -1650],
    [TO, -1650],
    [TO, -450],
    [135, -450],
    [135, -1300],
    [-1065, -1300],
    [pit, ground(pit)],
    [out, ground(out)],
  ];
  d.hatch('hatch.teren', terrain, false, clearings(BURIED));
  d.hatch('hatch.zasypy', [
    [-465, -1300],
    [-1065, -1300],
    [pit, ground(pit)],
    [-935, ground(-935)],
    [-935, ground(-935) - 150],
    [-439, GROUND - 150],
    [-439, -800],
    [-465, -800],
  ]);
  d.hatch('hatch.zasypy', [
    [-15, -800],
    [135, -800],
    [135, -450],
    [-15, -450],
  ]);
  const path: Points = [
    [-439, GROUND],
    [-935, ground(-935)],
    [-935, ground(-935) - 150],
    [-439, GROUND - 150],
  ];
  d.hatch('hatch.sterk', path, true);
  d.line(
    [
      [-1065, -1300],
      [pit, ground(pit)],
    ],
    { pen: 2, lineType: 'dashed' },
  );
  d.line(
    [
      [out, ground(out)],
      [-439, GROUND],
    ],
    { pen: 6 },
  );
}

/** Popis skladby podlahy a desky shora dolů (maketa R1): svislá čára s tečkou v každé vrstvě. */
function layers(d: Detail): void {
  const [x, top, step] = [420, 700, 75];
  const rows: readonly (readonly [number, string])[] = [
    [-2, 'vinylová podlaha 5'],
    [-28, 'anhydrit 45'],
    [-100, 'podlahový EPS 100'],
    [-148, 'hydroizolace, i proti radonu'],
    [-225, 'železobeton C20/25 150, KARI 150/150/6'],
    [-375, 'štěrk 16/32, zhutněný 150'],
    [-520, 'rostlý terén'],
  ];
  d.line(
    [
      [x, top],
      [x, -520],
    ],
    { pen: 1 },
  );
  rows.forEach(([z, text], i) => {
    const y = top - i * step;
    d.draw({ kind: 'circle', center: at(x, z), radius: 9 }, { pen: 3 });
    d.line(
      [
        [x, y],
        [x + 35, y],
      ],
      { pen: 1 },
    );
    d.draw({ kind: 'text', at: at(x + 50, y - 16), text, height: 2.5 });
  });
}

/** Výztuž desky KARI a spára mezi tvárnicemi ztraceného bednění. */
function parts(d: Detail): void {
  d.line(
    [
      [-275, -255],
      [TO, -255],
    ],
    { pen: 3, lineType: 'dashed-short' },
  );
  d.line(
    [
      [-315, -550],
      [-15, -550],
    ],
    { pen: 2 },
  );
}

function measures(d: Detail): void {
  const xs = [-465, -315, -15, 135];
  xs.slice(1).forEach((x, i) => d.dim([xs[i] ?? 0, -1300], [x, -1300], [x - 50, -1430]));
  d.dim([-465, -1300], [-465, -800], [-620, -1000]);
  d.dim([-465, -800], [-439, GROUND], [-620, -500]);
  d.dim([-1065, -1300], [-1065, GROUND], [-1220, -800]);
  for (const z of [0, -150, -300]) d.level(TO + 210, z, TO + 60);
  d.level(420, -1300, 135);
  d.level(250, -800, -15);
  d.level(-1250, GROUND, -1330, 'left');
}

/** Řez A východní stěnou; vrací id řezu. */
export function footDetail(c: SampleContext, styleId: Id): Id {
  const [sectionId = ''] = c.run('section.create', {
    ...{ name: 'Detail A – pata obvodové stěny', mark: 'A', scale: SCALE, styleId, depth: 50 },
    ...{ start: { x: W + FROM, y: CUT_Y }, end: { x: W - TO, y: CUT_Y } },
    range: { bottom: -1650, top: 780 },
  });
  const d = new Detail(c, sectionId);
  soil(d);
  parts(d);
  layers(d);
  for (const n of NOTES) d.note(n);
  measures(d);
  return sectionId;
}
