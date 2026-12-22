// Vymyšlená vlastní šablona „Křeslo ušák“ (zátěžová zkouška 3D tvarů 2026-12-22): měkké čalouněné křeslo podle
// perokresby s kótami 880 × 800 × 1050, sed 430. Jen jazyk šablon – přechody mezi obrysy a kuželové nohy.
// Bod [x, y] je od levé zadní hrany křesla, pravá strana je zrcadlo.
import type { ContourSrc, CustomTemplateDef, Formula, LoftSection } from '../item-template/custom-types.ts';

type Pt = readonly [Formula, Formula, number?];

/** Obrys z bodů; třetí číslo = vyboulení hrany do dalšího bodu. */
const ring = (...pts: readonly Pt[]): ContourSrc => ({
  points: pts.map(([u, v]) => [u, v] as const),
  bulges: pts.map((p) => p[2] ?? 0),
});

/** Zadní líc ve výšce z: záda jsou zakloněná, posledních 50 mm svislá. */
const back = (z: string) => `max(0, záklon * (1 - (${z} - noha) / (výška - 50 - noha)))`;
/** Zadní vnější hrana boku ve výšce z: boky se dolů sbíhají. */
const edge = (z: string) => `132 - 108 * min(1, (${z} - noha) / (výška - 50 - noha))`;
/** Výška v podílu mezi područkou a vrškem. */
const up = (t: number) => `područka + (výška - područka) * ${t}`;

/**
 * Bok pod područkou v půdorysu: rovná vnější stěna a ostrá přední hrana (dolů ustupuje). Líc je o 0,4 mm před uchem a
 * válečkem, aby jejich spodní hrany ležely uvnitř a ve 3D nekreslily spáru.
 */
const web = (at: string, front: number, y: Formula, inner: number, rear = 170, sink = -0.4): LoftSection => ({
  at,
  contour: ring(
    [`${edge(at)} + ${sink}`, `${back(at)} + ${sink}`],
    [rear - 20, `${back(at)} + ${sink}`],
    [rear, `${back(at)} + 7`],
    [inner, y],
    [front, y],
  ),
});
/** Ucho v půdorysu: nos šířky 2r se středem x, předek v y; vnější hrana nosu je lem (zlom), vnitřní strana je oblá. */
const ear = (at: string, x: number, y: number, r: number, sink = 0): LoftSection => ({
  at,
  contour: ring(
    [edge(at), `${back(at)} + ${sink}`],
    [150, `${back(at)} + ${sink}`, 0.4142],
    [170, `${back(at)} + 20`],
    [x + r, y - r, 0.4142],
    [x, y, 0.17],
    [x - r, y - r * 0.52],
  ),
});
/** Oblý vršek ucha: ovál od zad (y0) k předku (y), už bez lemu. */
const crown = (at: string, x: number, y0: number, y: number, r: number): LoftSection => ({
  at,
  edge: false,
  contour: ring(
    [x - r - 1, y0],
    [x + r * 0.5, y0, 0.4142],
    [x + r + 1, y0 + r * 0.5],
    [x + r, y - r, 0.4142],
    [x, y, 0.4142],
    [x - r, y - r],
  ),
});

/** Váleček područky v řezu: x paty na boku, vyboulení ven, výška vršku a paty pod měrou „područka“. */
const roll = (y: Formula, foot: number, out: number, top: number, low: number): LoftSection => {
  const z = (f: number) => `područka - ${Math.round(top + (low - top) * f)}`;
  const a = foot - out;
  return {
    at: y,
    contour: ring(
      [foot + 14, 'područka - 165'],
      [140, 'područka - 165'],
      [129, z(0.68), 0.116],
      [a + (129 - a) * 0.81, z(0.2), 0.2355],
      [a + (129 - a) * 0.45, z(0), 0.4142],
      [a, z(0.5), 0.31],
      [foot, z(1)],
    ),
  };
};
/** Pravá strana téhož: zrcadlo šablony bere střed z nezrcadlených dílů, proto musí jeden díl sahat až k šířce. */
const onRight = (s: LoftSection): LoftSection => {
  const c = s.contour as { points: readonly (readonly [Formula, Formula])[]; bulges: readonly number[] };
  const n = c.bulges.length;
  return {
    ...s,
    contour: {
      points: c.points.map(([u, v]) => [`šířka - ${u}`, v] as const).reverse(),
      bulges: c.bulges.map((_, i) => c.bulges[(2 * n - 2 - i) % n] ?? 0),
    },
  };
};
const ROLLS = [
  roll(150, 84, 0.5, 84, 125),
  roll(246, 69, 1, 68, 124),
  roll(268, 67, 15, 63, 126),
  roll(310, 63, 27, 56, 128),
  roll('předek - 160', 45, 34, 20, 124),
  roll('předek', 37, 37, 0, 113),
];
const armRoll = (id: string, name: string, sections: readonly LoftSection[]) => ({
  ...{ id, name, role: 'fabric', x: 0, y: 0, z: 0 },
  shape: { ...{ kind: 'loft' as const, axis: 'y' as const, smooth: true, segments: 48 }, sections },
});

/** Opěrák v půdorysu: rovná záda těsně před zadním lícem a vypouklý předek. */
const pillow = (at: string, inset: number, depth: number, mark: 'always' | false = false): LoftSection => ({
  at,
  contour: { dShape: [`šířka - ${2 * inset}`, depth, 0, 2] },
  shift: [0, `${back(at)} + 1`],
  edge: mark,
});

/** Sedák v příčném řezu (šířka, spodek, vršek). */
const seat = (
  y: Formula,
  width: Formula,
  low: number,
  top: number,
  r: number,
  mark: 'always' | false = false,
) => ({
  at: y,
  edge: mark,
  contour: { roundRect: [width, top - low, r] },
  shift: [0, `sed + ${(top + low) / 2}`] as const,
});

/** Čelní lub: do předu se mírně rozšiřuje, přední rohy oblé. */
const rail = (at: Formula, rear: number, front: number): LoftSection => {
  const r = (x: number) => `šířka - ${x}`;
  return {
    at,
    contour: ring(
      ...([
        [rear, `${back(String(at))} + 4`],
        [r(rear), `${back(String(at))} + 4`],
        [r(front), 'hloubka - 46', 0.4],
        [r(front + 24), 'hloubka - 22'],
        [front + 24, 'hloubka - 22', 0.4],
        [front, 'hloubka - 46'],
      ] as const),
    ),
  };
};

const leg = (id: string, name: string, y: Formula, x: number) => ({
  ...{ id, name, role: 'wood', mirror: 'x' as const },
  shape: {
    ...{ kind: 'revolve' as const, axis: 'z' as const, segments: 24 },
    profile: ring([0, 0], [15, 0], [18, 4], [27, 'noha + 5'], [0, 'noha + 5']),
  },
  ...{ x, y, z: 0 },
});
const FABRIC = { role: 'fabric', x: 0, y: 0, z: 0 };
const LOFT_Z = { kind: 'loft', axis: 'z' } as const;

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
    {
      ...{ ...FABRIC, id: 'bok', name: 'Bok', mirror: 'x' },
      shape: {
        ...{ ...LOFT_Z, smooth: true, segments: 32 },
        sections: [
          web('noha', 120, 'předek - 76', 165),
          web('noha + (sed - noha) * 0.5', 88, 'předek - 66', 150),
          web('područka - 195', 51, 'předek + 0.4', 142, 144),
          web('područka - 158', 45, 'předek + 0.4', 142, 144),
          { ...web('područka - 100', 36, 'předek - 8', 112, 114, 5), edge: false },
        ],
      },
    },
    {
      ...{ ...FABRIC, id: 'ucho', name: 'Ucho', mirror: 'x' },
      shape: {
        ...{ ...LOFT_Z, smooth: true, segments: 48 },
        sections: [
          ear('područka - 300', 149, 172, 44, 2),
          ear('područka - 95', 124, 184, 44),
          ear(up(0.1), 120, 162, 45),
          ear(up(0.42), 117, 178, 46),
          { ...ear('výška - 50', 86, 203, 43), edge: false },
          crown('výška - 22', 75, 5, 192, 44),
          crown('výška - 7', 76, 32, 160, 29),
          crown('výška', 78, 78, 120, 9),
        ],
      },
    },
    armRoll('valecek-l', 'Váleček levý', ROLLS),
    armRoll('valecek-p', 'Váleček pravý', ROLLS.map(onRight)),
    {
      ...{ ...FABRIC, id: 'zada', name: 'Záda' },
      shape: {
        ...{ ...LOFT_Z, segments: 16 },
        sections: ['noha + 1', 'výška - 75', 'výška - 55'].map((at) => ({
          at,
          edge: false as const,
          contour: { roundRect: ['šířka - 260', 26, 0] },
          shift: ['šířka / 2', `${back(at)} + 13.5`] as const,
        })),
      },
    },
    {
      ...{ ...FABRIC, id: 'operak', name: 'Opěrák', x: 'šířka / 2' },
      shape: {
        ...{ ...LOFT_Z, smooth: true, rimFillet: 6 },
        sections: [
          pillow('(sed - 118)', 164, 157),
          pillow('(šev - 60)', 164, 141),
          pillow('šev', 164, 127, 'always'),
          pillow('(šev + 60)', 164, 141),
          pillow('(šev + 240)', 164, 123),
          pillow('(výška - 45)', 166, 95),
          pillow('(výška - 18)', 188, 83),
          pillow('(výška - 3)', 320, 55),
        ],
      },
    },
    {
      ...{ ...FABRIC, id: 'korpus', name: 'Čelní lub' },
      shape: {
        ...{ ...LOFT_Z, segments: 32 },
        sections: [rail('noha', 150, 113), { ...rail('sed - 115', 120, 95), edge: false }],
      },
    },
    {
      ...{ ...FABRIC, id: 'sedak', name: 'Sedák', x: 'šířka / 2' },
      shape: {
        ...{ kind: 'loft', axis: 'y', smooth: true, rimFillet: 8 },
        sections: [
          seat(150, 'šířka - 270', -126, -40, 20),
          seat('předek + 2', 'šířka - 270', -126, 4, 25),
          seat('předek + 12', 'šířka - 172', -126, 4, 40),
          seat('hloubka - 32', 'šířka - 162', -126, 3, 45),
          seat('hloubka - 13', 'šířka - 196', -111, 0, 36, 'always'),
          seat('hloubka', 'šířka - 260', -86, -28, 26),
        ],
      },
    },
    leg('noha-p', 'Noha přední', 'hloubka - 58', 162),
    leg('noha-z', 'Noha zadní', 185, 173),
  ],
};
