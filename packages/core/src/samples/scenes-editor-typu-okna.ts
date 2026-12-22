// Testovací scéna Editoru typů pro okna a dveře (docs/maketa-editor-typu.md, varianta A): 18 vymyšlených typů
// v pořadí seznamu makety – okno použité šestkrát, dveře, posuvné dveře a HS portál, tři střešní okna,
// čtyři typy zatím nepoužité. Vlevo podkroví se střešními okny, vpravo přízemí. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';
import { attic } from './scenes-vikyr.ts';

type Patch = Readonly<Record<string, unknown>>;

const FRAME = { width: 70, depth: 80, sash: 60 };
const GLASS = { glazing: 'trojsklo 4-16-4-16-4', thermal: '0,85' };
const CORE = { ref: 'core', offset: 0 };
const LINTEL = { on: true, height: 250, bearing: 150 };
const WINDOW: Patch = {
  frame: FRAME,
  placement: CORE,
  props: GLASS,
  lintel: LINTEL,
  hardware: { ventilation: true },
};
const LEVER = { handle: 'lever', rosette: 'rosette', lock: 'key', handleHeight: 1050 };

/** Šablona, název a úprava typu v pořadí značek O1–O11 a D1–D7. */
const TYPES: readonly (readonly [template: string, name: string, patch: Patch])[] = [
  ['okno-1k', 'Okno jednokřídlé', WINDOW],
  ['okno-2k', 'Okno dvoukřídlé se sloupkem', WINDOW],
  ['okno-stulp', 'Okno dvoukřídlé se štulpem', WINDOW],
  ['okno-3d', 'Okno trojdílné s nadsvětlíkem', WINDOW],
  ['okno-pevne', 'Okno pevné', { ...WINDOW, hardware: { handle: 'none' } }],
  [
    'okno-francouzske',
    'Okno francouzské',
    { ...WINDOW, hardware: { ventilation: true, handleHeight: 1050 } },
  ],
  ['okno-oblouk', 'Okno půlkruhové', WINDOW],
  ['okno-sikme', 'Okno šikmé pod střechou', { ...WINDOW, hardware: { handle: 'none' } }],
  ['stresni-kyvne-78x118', 'Střešní okno kyvné 78/118', { props: GLASS }],
  ['stresni-vyklopne-94x140', 'Střešní okno výklopně-kyvné 94/140', { props: GLASS }],
  ['stresni-vylez-66x118', 'Střešní výlez 66/118', { props: GLASS }],
  [
    'dvere-vchodove',
    'Dveře vchodové',
    {
      joint: 10,
      frame: { materialName: 'hliník' },
      door: { leaf: 70, threshold: 20 },
      placement: CORE,
      hardware: {
        handle: 'pull',
        rosette: 'plate',
        lock: 'cylinder',
        hinges: 3,
        handleHeight: 1050,
        closer: true,
      },
    },
  ],
  ['dvere-1k', 'Dveře jednokřídlé 800', { hardware: LEVER }],
  ['dvere-sklo', 'Dveře prosklené 800', { hardware: LEVER }],
  ['dvere-2k', 'Dveře dvoukřídlé 1450', { hardware: LEVER }],
  ['dvere-posuvne', 'Dveře posuvné 800', { hardware: { handle: 'flush', rosette: 'none', lock: 'none' } }],
  [
    'dvere-balkonove',
    'Dveře balkonové',
    {
      ...WINDOW,
      frame: { ...FRAME, materialName: 'plast' },
      door: { threshold: 20 },
      hardware: { handle: 'window', handleHeight: 1050, ventilation: true },
    },
  ],
  [
    'hs-portal',
    'HS portál',
    {
      ...WINDOW,
      frame: { ...FRAME, depth: 160, materialName: 'plast' },
      door: { leaf: 70, threshold: 20 },
      hardware: { handle: 'slide', lock: 'cylinder', handleHeight: 1050 },
    },
  ],
];

/** Značky zleva doprava ve stěnách přízemí (x od levého rohu, mm). */
const SOUTH = [
  ['O1', 1200],
  ['O2', 3400],
  ['O2', 5900],
  ['O2', 8400],
  ['O4', 11200],
  ['D1', 14000],
  ['O3', 16600],
  ['O3', 19000],
  ['O6', 21200],
  ['O6', 23000],
] as const;
const NORTH = [
  ['O1', 1200],
  ['O1', 3000],
  ['O1', 4800],
  ['O2', 7200],
  ['O2', 9700],
  ['O2', 12200],
  ['O7', 14600],
  ['D7', 17600],
  ['D6', 20600],
  ['D6', 22600],
] as const;
const INNER = [
  ['D2', 1200],
  ['D2', 3000],
  ['D2', 4800],
  ['D2', 6600],
  ['D2', 8400],
  ['D2', 10200],
  ['D2', 12000],
  ['D3', 13800],
  ['D3', 15600],
  ['D4', 17800],
  ['D5', 20400],
] as const;

const X0 = 14000;
const WIDTH = 24600;
const DEPTH = 9000;

function groundFloor(c: SampleContext, typeOf: (mark: string) => string) {
  const wall = (type: string, a: [number, number], b: [number, number]) =>
    c.run('wall.create', {
      storeyId: c.storeyId,
      typeId: c.type(type),
      autoConnect: true,
      path: { kind: 'line', start: vec(X0 + a[0], a[1]), end: vec(X0 + b[0], b[1]) },
    })[0] as string;
  const row = (wallId: string, y: number, list: readonly (readonly [string, number])[]) =>
    list.forEach(([mark, x]) =>
      c.run('window.place', { wallId, typeId: typeOf(mark), center: vec(X0 + x, y) }),
    );
  const outer = 'Obvodová zateplená 465';
  row(wall(outer, [0, 0], [WIDTH, 0]), 0, SOUTH);
  wall(outer, [WIDTH, 0], [WIDTH, DEPTH]);
  row(wall(outer, [WIDTH, DEPTH], [0, DEPTH]), DEPTH, NORTH);
  wall(outer, [0, DEPTH], [0, 0]);
  row(wall('Příčka 150', [0, 5000], [WIDTH, 5000]), 5000, INNER);
}

export const EDITOR_TYPU_OKNA: Sample = {
  key: 'editor-typu-okna',
  title: 'Editor typů – Okna a dveře s velkým náhledem',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Přízemí a podkroví s 18 typy oken a dveří (okno O2 je použité 6×, čtyři typy zatím vůbec). Otevři ' +
    's ?flags=editor-typu-okna. Zkus: 1) vyber okno O2 a v panelu Typ klikni na Upravit typ – nebo otevři Editor typů ▸ Okna ' +
    'a dveře. 2) Najeď vpravo na pole: náhled se přepne na správný pohled a míru ukáže oranžově. 3) Klikni na kótu ' +
    'v náhledu a přepiš ji; klikni na parapet nebo překlad – otevře se jeho sekce. 4) Osazení a ostění: dlaždice ' +
    's výřezem půdorysu. 5) „Upravit jen kopii…“ přiřadí kopii oknům vybraným v modelu. 6) Nový ▾: šablony s obrázky. ' +
    '7) Střešní okno O9 – sekce Ostění a obložení (nahoře a dole).',
  build(c) {
    const roofId = attic(c);
    const ids = TYPES.map(([template, name, patch]) => {
      const typeId = c.run('windowType.create', { template, name })[0] as string;
      c.run('windowType.update', { typeId, ...patch });
      return typeId;
    });
    const typeOf = (mark: string) =>
      ids.find((id) => c.model.windowTypes[id]?.mark === mark) ?? (ids[0] as string);
    for (const [mark, x] of [
      ['O9', 1500],
      ['O9', 3500],
      ['O9', 5500],
      ['O10', 8000],
    ] as const)
      c.run('roofWindow.place', { roofId, point: vec(x, 1500), typeId: typeOf(mark), sill: 1000 });
    groundFloor(c, typeOf);
  },
};
