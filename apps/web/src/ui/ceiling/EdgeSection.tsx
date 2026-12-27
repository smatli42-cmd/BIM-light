// Velký řez hranou s kótami na stránce hrany (docs/navrh-podhledy, okRez a rezDetail): strop, desky, CD profily se
// závěsy, světlo a kóty. Tvar desek je tentýž průřez, ze kterého jádro staví 3D a řez (edge-profile.ts).
import { isCurtain, LED, type EdgePart, type ProfiledRun } from '@bim-light/core';
import { DimLine, sectionDims } from './edge-section-dims.tsx';
import type { P } from './edge-shapes.ts';

/** Rozsah obrázku (mm): vlevo a vpravo od hrany nejméně SIDE, u stěny jen kousek zdi; široký tvar ho roztáhne. */
const SIDE = 330;
const WALL = 60;
/** Mezera mezi vyšší deskou a stropem v obrázku; skutečná může být jakákoli. */
const OVER = 90;
/** Výška písma kót (mm řezu, maketa). */
const TEXT = 21;

const at = ([x, y]: P) => `${x.toFixed(1)} ${(-y).toFixed(1)}`;
const line = (l: readonly P[]) => `M${l.map(at).join('L')}`;
const rect = (x0: number, x1: number, y0: number, y1: number): P[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

const ROLE = { board: 'r-deska', metal: 'r-al', led: 'r-led', moulding: 'r-lista' } as const;

/** Díl průřezu; `dx` posune ukončení u stěny tak, aby líc stěny byl v nule. */
function Part({ part, dx }: { part: EdgePart; dx: number }) {
  const ring: P[] =
    'points' in part
      ? part.points.map((q): P => [q.x + dx, q.z])
      : rect(part.x0 + dx, part.x1 + dx, part.z0, part.z1);
  return <path class={ROLE[part.role]} d={`${line(ring)}Z`} />;
}

/** CD profil na desce a jeho závěs ke stropu. */
const Rail = ({ x, y, top }: { x: number; y: number; top: number }) => (
  <>
    <path
      class="d-zav"
      d={line([
        [x, y + 27],
        [x, top],
      ])}
    />
    <path class="d-cd" d={`${line(rect(x - 30, x + 30, y, y + 27))}Z`} />
  </>
);

/** Světlo LED pásku: z kaslíku na vyšší desku, z hrany ven, u stěny na stěnu nebo za záclonu. */
function beam(p: ProfiledRun, dz: number, dx: number, side: number): P[] {
  const { led, hi } = p.profile;
  if (led === null) return [];
  const { kind, height = 0, width: w = 0, strip } = p.run.type;
  if (kind === 'ledWall')
    return [
      [led + dx, 14],
      [0, 110],
      [0, -100],
    ];
  if (kind === 'curtainLed')
    return [
      [led + dx, height],
      [-w * 0.45, 140],
      [-w * 0.45, -60],
    ];
  if (kind === 'ledCorner')
    return [
      [led, height / 2],
      [180, height / 2 - 60],
      [180, height / 2 + 60],
    ];
  const y = strip === 'face' ? 12.5 + LED.height : height;
  const slope = strip === 'face' ? (height + 6 - y) / Math.max(4, 8 - led) : 0.4;
  return [
    [led, y],
    [hi, dz - 7],
    [Math.min(side, led + (dz - y) / Math.max(0.12, slope)), dz - 7],
  ];
}

/** Záclona pod kolejnicí. */
const Curtain = ({ w, dz }: { w: number; dz: number }) => (
  <path
    class="r-latka"
    d={`M${-w * 0.42} ${-dz + 20}c14 50 -14 80 0 ${(dz + 80) / 2}s-14 80 0 ${(dz + 80) / 2 - 20}`}
  />
);

/** Kde jsou profily roštu: kraj obrázku a vedle hrany, když se vejde. */
function rails(end: number, neck: number, hi: number | null, dz: number, side: number): P[] {
  const low = 12.5;
  return [
    [60 - side, low],
    ...(end - 45 > 130 - side ? [[end - neck - 45, low] as const] : []),
    ...(hi === null ? [] : [[side - 70, dz + low] as const]),
    ...(hi !== null && hi < side - 210 ? [[hi + 45, dz + low] as const] : []),
  ];
}

/** Zavřené ukončení u stěny: úhelník pod deskou. */
const Angle = () => (
  <path
    class="r-al2"
    d={`${line([
      [0, 6],
      [-30, 6],
    ])}${line([
      [0, 6],
      [0, 34],
    ])}`}
  />
);

/** Strop nad podhledem a u ukončení i stěna. */
const Structure = ({
  wall,
  right,
  top,
  side,
}: {
  wall: boolean;
  right: number;
  top: number;
  side: number;
}) => (
  <>
    <path class="r-beton" d={`${line(rect(-side, right, top, top + 60))}Z`} />
    <path
      class="r-lic"
      d={line([
        [-side, top],
        [right, top],
      ])}
    />
    {wall && <path class="r-beton" d={`${line(rect(0, right, -120, top))}Z`} />}
    {wall && (
      <path
        class="r-lic"
        d={line([
          [0, top],
          [0, -120],
        ])}
      />
    )}
  </>
);

/** Vodorovné desky obou výšek s profily a závěsy. */
function Boards(p: {
  x: ProfiledRun;
  dz: number;
  end: number;
  hi: number | null;
  right: number;
  top: number;
  side: number;
}) {
  const { x, dz, end, hi, right, top, side } = p;
  const { neck } = x.profile;
  const thick = x.low.top - x.low.bottom;
  return (
    <>
      {rails(end, neck === null ? 0 : -neck, hi, dz, side).map(([a, y]) => (
        <Rail key={`${a}|${y}`} x={a} y={y} top={top} />
      ))}
      <path class="r-deska" d={`${line(rect(-side, end, 0, thick))}Z`} />
      {hi !== null && <path class="r-deska" d={`${line(rect(hi, right, dz, dz + thick))}Z`} />}
    </>
  );
}

/** `structure` = spodní líc stropu; deska dotažená ke stěně vlastní čelo nemá, v řezu se ukáže její snížení. */
export function EdgeSection({ p, structure }: { p: ProfiledRun; structure: number }) {
  const { run, profile } = p;
  const { type } = run;
  const wall = !!run.wall;
  const dz = (run.place === 'wall' ? structure : run.top) - run.bottom;
  // Ukončení u stěny má v průřezu nulu na hraně desky, v obrázku na líci stěny.
  const dx = wall && run.place === 'edge' ? -(type.width ?? 0) : 0;
  const free = !wall && !run.upper;
  const [lo, hi] = [dx + profile.lo, wall || free ? null : profile.hi];
  const side = Math.max(SIDE, 150 - lo, (hi ?? 0) + 150);
  const [right, top] = [wall ? WALL : side, wall || free ? dz : dz + OVER];
  // U velkého řezu roste i písmo a odstup kót, ať je v panelu čitelné.
  const size = Math.max(1, side / SIDE, top / 450);
  const lit = beam(p, dz, dx, side);
  const under = wall ? Math.max(122, (isCurtain(type.kind) ? 122 : 64) * size) : 74 * size;
  const box = [-side - 10, -top - 62, right + side + 20, top + 62 + under];
  return (
    <div class="cl-rez" data-testid="ceiling-edge-section">
      <svg class="cl-pic" viewBox={box.join(' ')} role="img" aria-label={`Řez: ${type.name}`}>
        {lit.length > 0 && <path class="r-svit" d={`${line(lit)}Z`} />}
        <Structure wall={wall} right={right} top={top} side={side} />
        <Boards x={p} dz={dz} end={lo} hi={hi} right={right} top={top} side={side} />
        {(type.kind === 'fixed' || type.kind === 'moulding') && <Angle />}
        {profile.parts.map((part, i) => (
          <Part key={i} part={part} dx={dx} />
        ))}
        {(type.kind === 'curtain' || type.kind === 'curtainLed') && <Curtain w={type.width ?? 0} dz={dz} />}
        {sectionDims(type, { wall, dz, side, size }).map((d) => (
          <DimLine key={`${d.a.join()}|${d.b.join()}`} d={d} size={TEXT * size} />
        ))}
        {type.kind === 'sloped' && (
          <text
            class="k-t"
            x={34 * size}
            y={-12 * size}
            font-size={TEXT * size}
          >{`${type.angle ?? 45}°`}</text>
        )}
      </svg>
    </div>
  );
}
