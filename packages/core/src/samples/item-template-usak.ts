// Vymyšlená vlastní šablona „Křeslo ušák“ (STAV-tvary-3d J, P, L): čalouněné křeslo 880 × 800 × 1050, sed 430. Boky,
// uši a záda jsou jedno těleso se zaoblenými spoji a společnou zakloněnou zadní rovinou, lem a švy vedou po povrchu.
// Bod [x, y] je od levé zadní hrany křesla.
import type {
  ContourSrc,
  CustomTemplateDef,
  Formula,
  LoftSection,
  PartDef,
} from '../item-template/custom-types.ts';
import type { TrimShape } from '../item-template/trim-types.ts';

type Pt = readonly [Formula, Formula, number?];

/** Obrys z bodů; třetí číslo = vyboulení hrany do dalšího bodu. */
const ring = (...pts: readonly Pt[]): ContourSrc => ({
  points: pts.map(([u, v]) => [u, v] as const),
  bulges: pts.map((p) => p[2] ?? 0),
});
const QUARTER = 0.4142;

/** Zadní rovina ve výšce z. */
const back = (z: string) => `záklon * (1 - (${z} - noha) / (výška - noha))`;
/** Zadní vnější hrana boku ve výšce z: boky se dolů sbíhají. */
const edge = (z: string) => `128 - 104 * (${z} - noha) / (výška - noha)`;

/** Bok s područkou v příčném řezu: vrch a vnější kraj válečku, jeho poloměr, pata pod válečkem a vnitřní líc. */
interface Arm {
  readonly top: number;
  readonly out: number;
  readonly r: number;
  readonly foot: number;
  readonly low: number;
  readonly inner: number;
  /** Vnější hrana boku dole. */
  readonly base?: number;
}
const arm = (at: Formula, a: Arm): LoftSection => ({
  at,
  contour: ring(
    [a.base ?? 128, 'noha'],
    [184, 'noha'],
    [a.inner + 4, 'sed - 60'],
    [a.inner - 2, 'sed'],
    [a.inner, `područka - ${a.top + a.inner - a.out - a.r}`, QUARTER],
    [a.out + a.r, `područka - ${a.top}`, QUARTER],
    [a.out, `područka - ${a.top + a.r}`, 0.33],
    [a.foot, `područka - ${a.low}`],
  ),
});
/** Pravá strana téhož: zrcadlo šablony bere střed z nezrcadlených dílů, proto musí jeden díl sahat až k šířce. */
const onRight = (s: LoftSection): LoftSection => {
  const c = s.contour as { points: readonly (readonly [Formula, Formula])[]; bulges: readonly number[] };
  const n = c.bulges.length;
  return {
    ...s,
    contour: {
      points: c.points.map(([u, v]) => [`šířka - (${u})`, v] as const).reverse(),
      bulges: c.bulges.map((_, i) => c.bulges[(2 * n - 2 - i) % n] ?? 0),
    },
  };
};
/** Vzadu je bok schovaný v uchu, před jeho předkem z něj plynule vystoupí. */
const ARMS = [
  arm(60, { top: 80, out: 140, r: 24, foot: 136, low: 130, inner: 180, base: 172 }),
  arm(170, { top: 66, out: 70, r: 34, foot: 79, low: 134, inner: 162, base: 134 }),
  arm(270, { top: 56, out: 40, r: 42, foot: 63, low: 136, inner: 148, base: 126 }),
  arm(430, { top: 34, out: 20, r: 50, foot: 54, low: 130, inner: 138, base: 121 }),
  { ...arm('předek', { top: 0, out: 0, r: 57, foot: 40, low: 112, inner: 134, base: 115 }), edge: true },
];

/** Vnitřní líc ucha za opěrákem. */
const inner = (at: string, t: number) => `max(200, ${edge(at)} + ${t + 4})`;

/** Ucho v půdorysu ve výšce at: tloušťka t, předek v y; vnější přední hrana je ostrá (vede po ní lem). */
const ear = (at: string, t: number, y: number, sink = 0): LoftSection => ({
  at,
  contour: ring(
    [`${edge(at)} + ${sink}`, -60],
    [inner(at, t), -60],
    [inner(at, t), `min(${back(at)} + 45, ${y - 60})`],
    [`${edge(at)} + ${t}`, y - 46, QUARTER],
    [`${edge(at)} + ${t - 46}`, y, 0.15],
    [`${edge(at)} + ${sink}`, y - 14],
  ),
});

/** Opěrák ve výšce z (dráha jde vzhůru, v obrysu míří druhá osa dozadu): vypouklý předek, záda odřízne rovina. */
const PILLOW: readonly (readonly [string, number])[] = [
  ['(noha + 4)', 190],
  ['(sed - 30)', 148],
  ['(sed + 50)', 172],
  ['(šev - 40)', 156],
  ['šev', 140],
  ['(šev + 70)', 154],
  ['(výška - 120)', 124],
  ['výška', 104],
];
const pillow = ([at, front]: readonly [string, number]): ContourSrc => {
  const side = `-(${back(at)} + ${front - 36})`;
  return ring(['-(šířka / 2 - 160)', side, 0.13], ['šířka / 2 - 160', side], ['šířka / 2 - 160', 60], ['-(šířka / 2 - 160)', 60]); // prettier-ignore
};

/** Sedák v půdorysu: mezi područkami užší, před nimi přes celý lub; v míří dozadu (dráha jde vzhůru). */
const CUSHION: ContourSrc = ring(
  ['-(šířka / 2 - 81)', '-(hloubka - 34)', QUARTER],
  ['-(šířka / 2 - 115)', '-hloubka'],
  ['šířka / 2 - 115', '-hloubka', QUARTER],
  ['šířka / 2 - 81', '-(hloubka - 34)'],
  ['šířka / 2 - 81', '-(předek + 21)', QUARTER],
  ['šířka / 2 - 98', '-(předek + 4)'],
  ['šířka / 2 - 137', '-(předek + 4)'],
  ['šířka / 2 - 137', -150],
  ['-(šířka / 2 - 137)', -150],
  ['-(šířka / 2 - 137)', '-(předek + 4)'],
  ['-(šířka / 2 - 98)', '-(předek + 4)', QUARTER],
  ['-(šířka / 2 - 81)', '-(předek + 21)'],
);

/** Čelní lub přes celou šířku před područkami, za nimi schovaný; přední rohy oblé. */
const rail = (at: Formula, front: number): LoftSection => ({
  at,
  contour: ring(
    [150, 160],
    ['šířka - 150', 160],
    ['šířka - 150', 'předek - 1'],
    [`šířka - ${front}`, 'předek - 1'],
    [`šířka - ${front}`, 'hloubka - 46', QUARTER],
    [`šířka - ${front + 24}`, 'hloubka - 22'],
    [front + 24, 'hloubka - 22', QUARTER],
    [front, 'hloubka - 46'],
    [front, 'předek - 1'],
    [150, 'předek - 1'],
  ),
});

const FABRIC = { role: 'fabric', x: 0, y: 0, z: 0 };
const LOFT_Z = { kind: 'loft', axis: 'z' } as const;
const side = (id: string, name: string, sections: readonly LoftSection[]): PartDef => ({
  ...{ ...FABRIC, id, name },
  shape: { kind: 'loft', axis: 'y', smooth: true, segments: 64, sections },
});
const leg = (id: string, name: string, y: Formula, x: number): PartDef => ({
  ...{ id, name, role: 'wood', mirror: 'x' },
  shape: {
    ...{ kind: 'revolve', axis: 'z', segments: 24 },
    profile: ring([0, 0], [15, 0], [18, 4], [27, 'noha + 5'], [0, 'noha + 5']),
  },
  ...{ x, y, z: 0 },
});
const trim = (
  id: string,
  name: string,
  shape: Omit<TrimShape, 'kind'>,
  more: Partial<PartDef> = {},
): PartDef => ({
  ...{ ...FABRIC, id, name },
  shape: { kind: 'trim', ...shape },
  ...more,
});

export const WING_CHAIR: CustomTemplateDef = {
  name: 'Křeslo ušák',
  markPrefix: 'KU',
  function: 'furniture',
  mounts: ['free'],
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 880, min: 780, max: 1000 },
    { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 800, min: 740, max: 900 },
    { key: 'výška', label: 'Výška', unit: 'mm', default: 1050, min: 980, max: 1150 },
    { key: 'sed', label: 'Výška sedu', unit: 'mm', default: 430, min: 400, max: 470 },
    { key: 'područka', label: 'Výška područek', unit: 'mm', default: 650, min: 620, max: 690 },
    { key: 'noha', label: 'Výška noh', unit: 'mm', default: 120, min: 80, max: 150 },
    { key: 'záklon', label: 'Záklon zad', unit: 'mm', default: 140, min: 80, max: 160 },
    { key: 'lem', label: 'Průměr lemu', unit: 'mm', default: 7, min: 0, max: 10 },
  ],
  derived: [
    { key: 'předek', formula: 'hloubka - 64' },
    { key: 'šev', formula: 'sed + (výška - sed) * 0.33' },
  ],
  roles: [
    { key: 'fabric', label: 'Látka' },
    { key: 'wood', label: 'Dřevo' },
  ],
  parts: [
    side('bok-l', 'Bok levý', ARMS),
    { ...side('bok-p', 'Bok pravý', ARMS.map(onRight)), join: { to: 'bok-l', radius: 24 } },
    {
      ...{ ...FABRIC, id: 'ucho', name: 'Ucho', mirror: 'x', join: { to: 'bok-l', radius: 24 } },
      shape: {
        ...{ ...LOFT_Z, smooth: true, segments: 48, rimFillet: 38 },
        sections: [
          ear('noha', 100, 270),
          ear('(područka - 110)', 98, 180),
          ear('(područka + 30)', 96, 166),
          ear('(područka + (výška - područka) * 0.45)', 97, 184),
          ear('(výška - 100)', 98, 206),
          ear('(výška - 40)', 97, 204),
          { ...ear('výška', 96, 182), edge: false },
        ],
      },
    },
    {
      ...{ ...FABRIC, id: 'zada', name: 'Záda', join: { to: 'bok-l', radius: 0 } },
      shape: {
        ...LOFT_Z,
        segments: 16,
        sections: ['noha', 'výška - 60'].map((at) => ({
          at,
          contour: { points: [[150, -60], ['šířka - 150', -60], ['šířka - 150', `${back(at)} + 40`], [150, `${back(at)} + 40`]] }, // prettier-ignore
        })),
      },
    },
    {
      ...{ ...FABRIC, id: 'operak', name: 'Opěrák', x: 'šířka / 2' },
      shape: {
        ...{ kind: 'sweep', smooth: true, up: '-y', endFillet: 45, segments: 64 },
        path: PILLOW.map(([z]) => ({ x: 0, y: 0, z })),
        sections: PILLOW.map((x, at) => ({ at, contour: pillow(x) })),
      },
    },
    {
      ...{ ...FABRIC, id: 'zadni-rovina', name: 'Zadní rovina', role: 'odečíst' },
      from: ['bok-l', 'ucho', 'zada', 'operak'],
      dx: 'šířka',
      shape: {
        ...{ kind: 'extrusion', axis: 'x', fit: 'exact' },
        contour: ring(
          [-200, 'noha - 20'],
          [back('(noha - 20)'), 'noha - 20'],
          [back('(výška + 20)'), 'výška + 20'],
          [-200, 'výška + 20'],
        ),
      },
    },
    {
      ...{ ...FABRIC, id: 'korpus', name: 'Čelní lub' },
      shape: {
        ...{ ...LOFT_Z, segments: 32 },
        sections: [rail('noha', 113), rail('sed - 112', 84)],
      },
    },
    {
      ...{ ...FABRIC, id: 'sedak', name: 'Sedák', x: 'šířka / 2', z: 'sed - 144' },
      shape: {
        ...{ kind: 'sweep', smooth: true, up: '-y', startFillet: 14, endFillet: 14, segments: 72 },
        // Sedák se mírně sklání dozadu.
        path: [{ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: 63 }, { x: 0, y: -1.5, z: 126 }], // prettier-ignore
        sections: [
          { at: 0, contour: { offset: CUSHION, by: 8 } },
          { at: 1, contour: CUSHION },
          { at: 2, contour: { offset: CUSHION, by: 8 } },
        ],
      },
    },
    leg('noha-p', 'Noha přední', 'hloubka - 58', 162),
    leg('noha-z', 'Noha zadní', 185, 173),
    trim('lem-podrucky', 'Lem područky', { on: 'bok-l', follow: 'edge', d: 'lem', path: [{ x: 140, y: 'předek', z: 'sed - 60' }, { x: 57, y: 'předek', z: 'područka' }, { x: 40, y: 'předek', z: 'područka - 112' }, { x: 128, y: 'předek', z: 'noha' }] }, { mirror: 'x' }), // prettier-ignore
    trim(
      'lem-ucha',
      'Lem ucha',
      {
        ...{ on: 'bok-l', follow: 'edge', d: 'lem' },
        path: [
          { x: edge('(područka - 45)'), y: 156, z: 'područka - 45' },
          { x: edge('(výška - 60)'), y: 190, z: 'výška - 60' },
        ],
      },
      { mirror: 'x' },
    ),
    ...[16, 112].map((z) =>
      trim(`lem-sedaku-${z}`, z === 16 ? 'Horní lem sedáku' : 'Dolní lem sedáku', {
        ...{ on: 'sedak', plane: { axis: 'z', at: `sed - ${z}` }, d: 'lem' },
        path: [81, 'šířka / 2', 'šířka - 81'].map((x, i) => ({
          x,
          y: i === 1 ? 'hloubka' : 'předek + 24',
          z: `sed - ${z}`,
        })),
      }),
    ),
    trim('sev-operaku', 'Šev opěráku', {
      ...{ on: 'operak', plane: { axis: 'z', at: 'šev' } },
      path: [160, 'šířka / 2', 'šířka - 160'].map((x, i) => ({
        x,
        y: i === 1 ? `${back('šev')} + 140` : `${back('šev')} + 90`,
        z: 'šev',
      })),
    }),
  ],
};
