// Obrázek krovu z hranolů (K3 bod 5; vlastní kresba v duchu průvodce střech): technická izometrie tenkými
// čarami, stěny vyplněné barvou papíru (zakrývání), čela trámů šrafovaná (dřevo), aktivní prvek barvou
// zvýraznění motivu, u něj kóty šířky a výšky průřezu. Barvy jen z tokenů (styles/beam-schema.css).
import { capDims, ISO, sceneBox, sceneFaces, type P2, type Prism, type View } from './iso.ts';

let seq = 0;

const path = (pts: readonly P2[]) => `M${pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L')}Z`;

function Dim({ a, b, label }: { a: P2; b: P2; label: string }) {
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return (
    <g class="bp-dim">
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
      <circle cx={a[0]} cy={a[1]} r={0.22} />
      <circle cx={b[0]} cy={b[1]} r={0.22} />
      <text x={mx + 0.3} y={my + 0.3}>
        {label}
      </text>
    </g>
  );
}

export interface BeamPictureProps {
  prisms: readonly Prism[];
  /** Zvýrazněné druhy (role). */
  active: readonly string[];
  /** Klik na prvek (role); bez něj obrázek jen ukazuje. */
  onPick?: (kind: string) => void;
  /** Kóty průřezu u prvního aktivního prvku. */
  dims?: boolean;
  testid?: string;
  /** Popis pro čtečky a bublinu. */
  label: string;
  /** Názvy druhů pro bublinu u prvku. */
  names?: Readonly<Record<string, string>>;
  class?: string;
  /** Směr pohledu (výchozí izometrie). */
  view?: View;
}

export function BeamPicture(p: BeamPictureProps) {
  const id = `bp-hatch-${++seq}`;
  const box = sceneBox(p.prisms, 1.2, p.view ?? ISO);
  const on = (k: string) => p.active.includes(k);
  const first = p.prisms.find((x) => on(x.kind));
  const d = p.dims && first ? capDims(first, 1.4, p.view ?? ISO) : null;
  const pick = p.onPick;
  return (
    <svg
      class={`beam-picture ${p.class ?? ''}`}
      data-testid={p.testid}
      viewBox={box.join(' ')}
      role="img"
      aria-label={p.label}
    >
      <defs>
        <pattern
          id={id}
          patternUnits="userSpaceOnUse"
          width="0.45"
          height="0.45"
          patternTransform="rotate(45)"
        >
          <line class="bp-hatch" x1="0" y1="0" x2="0" y2="0.45" />
        </pattern>
      </defs>
      {p.prisms.map((x, i) => {
        const cls = x.kind === 'wall' ? 'bp-wall' : on(x.kind) ? 'bp-on' : 'bp-off';
        // Prázdná skupina na prvek: test id a bublina (klik zachytí stěny níže).
        return (
          <g
            key={i}
            class={cls}
            data-testid={x.kind === 'wall' || !pick ? undefined : `beam-schema-${x.kind}`}
            onClick={pick && x.kind !== 'wall' ? () => pick(x.kind) : undefined}
          >
            {p.names?.[x.kind] && <title>{p.names[x.kind]}</title>}
          </g>
        );
      })}
      <Faces p={p} hatch={id} />
      {d && <Dim a={d.w[0]} b={d.w[1]} label={String(Math.round((first?.w ?? 0) * 100))} />}
      {d && <Dim a={d.h[0]} b={d.h[1]} label={String(Math.round((first?.h ?? 0) * 100))} />}
    </svg>
  );
}

/** Viditelné stěny od nejvzdálenější; čela trámů se šrafou. */
function Faces({ p, hatch: id }: { p: BeamPictureProps; hatch: string }) {
  const on = (k: string) => p.active.includes(k);
  const pick = p.onPick;
  return (
    <>
      {sceneFaces(p.prisms, p.view ?? ISO).map((f, i) => {
        const x = p.prisms[f.index] as Prism;
        const cls = x.kind === 'wall' ? 'bp-wall' : on(x.kind) ? 'bp-on' : 'bp-off';
        const click = pick && x.kind !== 'wall' ? () => pick(x.kind) : undefined;
        return (
          <g key={`f${i}`} class={cls} onClick={click}>
            {p.names?.[x.kind] && <title>{p.names[x.kind]}</title>}
            <path class="bp-face" d={path(f.pts)} />
            {f.cap && x.kind !== 'wall' && <path class="bp-cap" d={path(f.pts)} fill={`url(#${id})`} />}
          </g>
        );
      })}
    </>
  );
}
