// Obrázky tvarů hran podle schválené makety (docs/navrh-podhledy/rezy.js, obrRez): řez hranou se stropem, deskami,
// LED páskem a jeho světlem. Míry obrázku jsou výchozí míry tvaru, barvy má styles/ceiling-edge.css.
import { isWallKind, type AnyEdgeKind, type CeilingEdgeKind, type CeilingWallKind } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { DROP, DZ, SHAPES, T, type P, type Shape } from './edge-shapes.ts';

type Map2 = (p: P) => P;
const path = (l: readonly P[], f: Map2) =>
  l
    .map(f)
    .map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join('');

const Board = ({ l, f }: { l: readonly P[]; f: Map2 }) => (
  <>
    <path class="sdk0" d={path(l, f)} stroke-width={T} />
    <path class="sdk1" d={path(l, f)} stroke-width={T * 0.62} />
  </>
);
const Led = ({ at: [x, y] }: { at: P }) => <circle class="r-led" cx={x} cy={y} r="1.9" />;

/** Kužel světla od pásku: z kaslíku přes lem na vyšší desku, z hrany ven. */
function beam({ hi, led }: Shape): readonly P[] {
  if (!led) return [];
  const [x, y] = led;
  const out: P[] = [
    [x, y],
    [x + 126.5, y - 60],
    [x + 126.5, y + 60],
  ];
  if (hi === 0) return out;
  const far = Math.min(230, x + (DZ - y) / Math.max(0.12, (36 - y) / Math.max(4, 8 - x)));
  return [
    [x, y],
    [hi, DZ - 7],
    [far, DZ - 7],
  ];
}

function Between({ kind }: { kind: CeilingEdgeKind }) {
  const s = SHAPES[kind];
  const ox = kind === 'sloped' ? 42 : 52;
  const f: Map2 = ([x, y]) => [ox + x * 0.19, 54 - y * 0.19];
  const lit = beam(s);
  return (
    <>
      {lit.length > 0 && <path class="r-svit" d={`${path(lit, f)}Z`} />}
      <path class="r-strop" d={`M4 ${f([0, DZ + 60])[1]}H96`} />
      <Board
        l={[
          [-250, 0],
          [0, 0],
        ]}
        f={f}
      />
      <Board
        l={[
          [s.hi, DZ],
          [250, DZ],
        ]}
        f={f}
      />
      {s.parts.map((l, i) => (
        <Board key={i} l={l} f={f} />
      ))}
      {kind === 'ledCorner' && (
        <rect class="r-al" x={f([-14, 0])[0]} y={f([0, 30])[1]} width={16 * 0.19 + 1} height={30 * 0.19} />
      )}
      {s.led && <Led at={f(s.led)} />}
    </>
  );
}

const f: Map2 = ([x, y]) => [78 + x * 0.2, 54 - y * 0.2];

/** Otevřený kaslík u stěny: záclony (i s LED), nebo LED svítící na stěnu. */
function Open({ kind }: { kind: 'curtain' | 'curtainLed' | 'ledWall' }) {
  const w = { curtain: 200, curtainLed: 220, ledWall: 100 }[kind];
  const g: Map2 = ([x, y]) => f([x - w, y]);
  const at = (p: P) => g(p).join(' ');
  const led = kind === 'curtain' ? null : g(kind === 'ledWall' ? [-22, 14] : [12, 40]);
  const light =
    kind === 'ledWall'
      ? `L${f([0, 90]).join(' ')}L${f([0, -30]).join(' ')}Z`
      : `L${at([w * 0.55, 150])}L${at([w * 0.55, -20])}Z`;
  return (
    <>
      {led && <path class="r-svit" d={`M${led.join(' ')}${light}`} />}
      <Board
        l={[
          [-300, 0],
          [-w, 0],
        ]}
        f={f}
      />
      <Board
        l={[
          [0, 0],
          [0, kind === 'ledWall' ? 40 : DROP],
        ]}
        f={g}
      />
      {kind !== 'ledWall' && (
        <>
          <path class="r-kol" d={`M${at([w * 0.35, DROP - 6])}H${g([w * 0.75, 0])[0]}`} />
          <path class="r-latka" d={`M${at([w * 0.55, DROP - 12])}c3 9 -3 14 0 22s-3 14 0 22`} />
        </>
      )}
      {led && <Led at={led} />}
    </>
  );
}

/** Podhled až ke stěně: zatmelený na úhelníku, se štukovou lištou, nebo se stínovou spárou. */
const Closed = ({ kind }: { kind: 'fixed' | 'gap' | 'moulding' }) => (
  <>
    <Board
      l={[
        [-300, 0],
        [kind === 'gap' ? -34 : 0, 0],
      ]}
      f={f}
    />
    {kind === 'gap' ? (
      <path class="r-al2" d={`M${f([-34, -6]).join(' ')}V${f([0, 26])[1]}H78`} />
    ) : (
      <path class="r-al2" d="M78 50h-7M78 50v-6" />
    )}
    {kind === 'moulding' && <path class="r-lista" d="M78 55.5h-13q1 4 6 4.5t7 6z" />}
  </>
);

function AtWall({ kind }: { kind: CeilingWallKind }) {
  return (
    <>
      <path class="r-strop" d={`M4 ${54 - DROP * 0.2}H96`} />
      <path class="r-zed" d="M78 2h14v58h-14z" />
      <path class="r-lic" d="M78 2v58" />
      {kind === 'curtain' || kind === 'curtainLed' || kind === 'ledWall' ? (
        <Open kind={kind} />
      ) : (
        <Closed kind={kind} />
      )}
    </>
  );
}

const Pic = ({ children }: { children: ComponentChildren }) => (
  <svg class="cm-pic cl-pic" viewBox="0 0 100 62" aria-hidden="true">
    {children}
  </svg>
);

/** Řez hranou podhledu. */
export const EdgePic = ({ kind }: { kind: AnyEdgeKind }) => (
  <Pic>{isWallKind(kind) ? <AtWall kind={kind} /> : <Between kind={kind} />}</Pic>
);
