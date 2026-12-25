// Volby jedné terénní hrany (maketa DX3): druh, odchylka, výška zídky a konec bez výšky. V průvodci mění rozdělanou
// práci, v info boxu spouští příkaz terrain.setBreaklineHeights.
import { useState } from 'preact/hooks';
import { TOLERANCE, type BreaklineKind, type EdgeChange, type ResolvedEdge } from '@bim-light/core';
import {
  edgeVerdict,
  endChoice,
  endsOf,
  endTitle,
  KIND_NAMES,
  nearHeight,
  type EndChoice,
} from './edge-texts.ts';
import { Meters, Note } from './parts.tsx';
import { WriteHeight } from './SurveyIssues.tsx';

interface Props {
  readonly r: ResolvedEdge;
  readonly set: (c: EdgeChange) => void;
}

const isWall = (r: ResolvedEdge) => r.line.kind === 'wall' || r.line.kind === 'kerb';

export function EdgeKind({ r, set }: Props) {
  return (
    <>
      <select
        aria-label="Vybraná hrana je"
        data-testid="edge-kind"
        value={r.line.kind}
        onChange={(e) => set({ kind: e.currentTarget.value as BreaklineKind })}
      >
        {Object.entries(KIND_NAMES).map(([k, t]) => (
          <option key={k} value={k}>
            {t}
          </option>
        ))}
      </select>
      <p class="tw-hint">
        Další volby: zídka, obrubník, jen podklad. Zídka a obrubník mají horní i dolní výšku.
      </p>
    </>
  );
}

export function EdgeTolerance({ r, set }: Props) {
  return (
    <>
      <label class="tw-row">
        <span>Odchylka</span>
        <Meters
          value={(r.line.tolerance ?? TOLERANCE) * 100}
          digits={0}
          unit="cm"
          testid="edge-tolerance"
          label="Odchylka bodu od čáry v centimetrech"
          set={(cm) => set({ tolerance: Math.min(100, Math.max(1, cm)) / 100 })}
        />
      </label>
      <p class="tw-hint">Jak daleko smí bod od čáry ležet, aby k ní patřil.</p>
    </>
  );
}

const SIDES = [
  ['', 'podle okolních bodů'],
  ['left', 'vlevo ve směru čáry'],
  ['right', 'vpravo ve směru čáry'],
] as const;

/** Dolní výška zídky z jedné čáry: z bodů, nebo zapsaná výška zídky. */
export function WallHeight({ r, set }: Props) {
  if (!isWall(r) || r.line.foot) return null;
  const name = KIND_NAMES[r.line.kind];
  return (
    <>
      <h5>Dolní výška</h5>
      {r.state === 'low' && (
        <Note kind="warn" icon="tpl-warn">
          <b>Dolní výšku neznám.</b> U bodů na čáře je jen jedna. Zapiš, jak je {name} {r.line.kind === 'wall' ? 'vysoká' : 'vysoký'}.
        </Note>
      )}
      <label class="tw-row">
        <span>Výška</span>
        <Meters
          value={r.line.height ?? 0}
          digits={2}
          testid="edge-height"
          label={`Výška: ${name}`}
          set={(m) => set({ height: m > 0 ? m : null })}
        />
      </label>
      <p class="tw-hint">{r.line.height === undefined ? '0 = dolní výška je z bodů geodeta.' : 'Pata = hlava bez téhle výšky. 0 vrátí výšky z bodů.'}</p>
      <label class="tw-row">
        <span>Níž je</span>
        <select data-testid="edge-side" value={r.line.lowSide ?? ''} onChange={(e) => set({ lowSide: (e.currentTarget.value || null) as 'left' | 'right' | null })}>
          {SIDES.map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </select>
      </label>
    </>
  );
} // prettier-ignore

const ENDS: readonly (readonly [EndChoice, string, string])[] = [
  ['cut', 'Uříznout', 'Hrana skončí u posledního bodu, dál rozhodnou okolní body.'],
  ['around', 'Vzít z okolí', 'Výška se odečte z terénu z okolních bodů a označí se jako odhad.'],
  ['write', 'Zapsat', 'Napíšeš výšku konce sám.'],
];

function End({ r, set, side, shift }: Props & { side: 'start' | 'end'; shift: number }) {
  const [writing, setWriting] = useState(false);
  const chosen = writing ? 'write' : endChoice(r, side);
  const hint = ENDS.find(([k]) => k === chosen)?.[2];
  const give = (k: EndChoice) => {
    setWriting(k === 'write');
    if (k !== 'write') set({ [side]: k });
  };
  const put = (z: number) => {
    setWriting(false);
    set({ [side]: Math.round((z - shift) * 1000) / 1000 });
  };
  return (
    <>
      <h5>{endTitle(r, side)}</h5>
      <div class="tw-seg" role="radiogroup" aria-label={endTitle(r, side)}>
        {ENDS.map(([k, t]) => (
          <button type="button" role="radio" key={k} aria-checked={chosen === k} data-testid={`edge-${side}-${k}`} onClick={() => give(k)}>
            {t}
          </button>
        ))}
      </div>
      {writing && <WriteHeight near={nearHeight(r, side)} label="Výška konce hrany" set={put} />}
      <p class="tw-hint">{hint ?? 'Rozhodni, jak hrana skončí. Zatím končí u posledního bodu.'}</p>
    </>
  );
} // prettier-ignore

/** Konce bez výšky, nebo proč je hrana v pořádku. `shift` = posun výšek souboru, zapisuje se bez něj. */
export function EdgeEnds({ r, set, shift }: Props & { shift: number }) {
  const ends = endsOf(r);
  const [title, text] = edgeVerdict(r);
  if (ends.length)
    return (
      <>
        {ends.map((side) => (
          <End key={`${r.line.id} ${side}`} r={r} set={set} side={side} shift={shift} />
        ))}
      </>
    );
  if (r.state === 'low') return null;
  return (
    <>
      <h5 data-testid="edge-verdict">{title}</h5>
      <p class="tw-hint">{text}</p>
    </>
  );
}
