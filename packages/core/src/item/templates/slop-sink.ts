// Výlevka závěsná (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5): keramická nádoba 500 × 400 s hranou 400 nad
// podlahou, sklopná mřížka na kbelík. Baterie k ní je samostatný kus na stěnu. Značka je z makety.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import { CERAMIC, circle, drainOf, METAL, mmOf, shapeAt, waste } from './sanitary-parts.ts';
import { num, seg, type ItemTemplate } from './spec.ts';

/** Zadní plocha u stěny, okraj, zaoblení rohů a vnitřku (mm). */
const [BACK, SIDE, CORNER, INNER] = [70, 35, 30, 40];
/** Příčky mřížky: počet a průměr (mm). */
const [BARS, BAR] = [4, 10];

const outer = (at: string, k: number) => ({
  ...{ at, contour: { roundRect: [`width * ${k}`, `depth * ${k}`, 10, CORNER] } },
  shift: [0, `depth * ${k / 2}`] as const,
});
const inner = (at: string, k: number, y: string, edge = false) => ({
  ...{ at, contour: { roundRect: [`iw * ${k}`, `il * ${k}`, INNER] }, shift: [0, y] as const },
  ...(edge && { edge }),
});

export const SLOP_SINK: ItemTemplate = builtinItemTemplate(
  {
    ...{ id: 'slopSink', name: 'Výlevka', markPrefix: 'VL', ifcPredefined: 'SINK', function: 'fixture' },
    params: [
      mmOf('width', 'Šířka', 500, 380, 700),
      mmOf('depth', 'Hloubka', 400, 300, 550),
      mmOf('rim', 'Výška hrany', 400, 350, 900),
      mmOf('bowl', 'Výška nádoby', 300, 180, 330),
      drainOf(180, 700),
    ],
    derived: [
      { key: 'iw', formula: `width - ${2 * SIDE}` },
      { key: 'il', formula: `depth - ${BACK + SIDE}` },
      { key: 'iy', formula: `${BACK} + il / 2` },
      // Dno je blíž ke stěně, nádoba se dolů zužuje.
      { key: 'low', formula: 'depth * 0.35 + 10' },
    ],
    checks: [{ formula: 'drain < rim', message: 'osa odpadu musí být pod hranou výlevky' }],
    roles: [CERAMIC, METAL],
    parts: [
      {
        ...{ id: 'nadoba', name: 'Nádoba', role: 'body' },
        shape: {
          ...{ kind: 'loft', axis: 'z', rimFillet: 8, baseFillet: 15 },
          sections: [outer('rim - bowl', 0.7), outer('rim - 60', 1), outer('rim', 1)],
          hollow: {
            ...{ rimFillet: 6, bottomFillet: 20 },
            sections: [inner('rim', 1, 'iy', true), inner('rim - bowl + 30', 0.62, 'low')],
          },
        },
        ...{ x: 'width / 2', y: 0, z: 0 },
      },
      waste({ x: 'width / 2', y: 'low', z: 'rim - bowl + 30' }),
      {
        ...{ id: 'mrizka', name: 'Příčka mřížky', role: 'metal' },
        shape: { kind: 'box' },
        ...{ x: `width / 2 - iw / 2 + (i + 0.5) * iw / n - ${BAR / 2}`, y: BACK - 5, z: `rim - ${BAR}` },
        ...{ dx: BAR, dy: 'il + 10', dz: BAR, repeat: { count: BARS } },
      },
    ],
  },
  {
    size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'rim') }),
    plan: (p) => {
      const [w, d] = [num(p, 'width'), num(p, 'depth')];
      const [iw, il] = [w - 2 * SIDE, d - BACK - SIDE];
      const outline = shapeAt('roundRect', [w, d, 10, CORNER], w / 2, d / 2, 'outline');
      const medium = [...outline, ...shapeAt('roundRect', [iw, il, INNER], w / 2, BACK + il / 2)];
      const bars = Array.from({ length: BARS }, (_, i) => SIDE + ((i + 0.5) * iw) / BARS);
      return {
        ...{ coarse: outline, medium },
        fine: [
          ...medium,
          circle(w / 2, BACK + il / 2, 45),
          ...bars.map((x) => seg(x, BACK + 20, x, d - SIDE - 20)),
        ],
      };
    },
  },
);
