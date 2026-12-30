// Parametry metody umístění nového trámu (maketa panelu trámů, část 1): volby se dvěma a třemi možnostmi jsou
// dlaždice s obrázkem, úhel a výška pásku pole s mírou na obrázku. Stav je v session/beam-place-defaults.
import { CROSS_PLACES, type CrossPlace, type WallPlateAlign } from '@bim-light/core';
import { beamDefaults } from '../../session/beam-defaults.ts';
import { beamPlaceDefaults, type BeamMethod } from '../../session/beam-place-defaults.ts';
import type { Session } from '../../session/session.ts';
import { NumField } from '../field-picture/NumField.tsx';
import { Row, Sub } from '../field-picture/parts.tsx';
import { crossTile, plateTile, postTile } from './dia-cuts.ts';
import { svgHtml } from '../kit/svg-html.ts';

/** Dlaždice voleb s obrázkem. */
function Tiles<T extends string>(p: {
  label: string;
  testid: string;
  value: T;
  options: readonly (readonly [T, string, string])[];
  onPick: (v: T) => void;
}) {
  return (
    <>
      <Sub>{p.label}</Sub>
      <div class="bmp-tiles" style={{ '--n': p.options.length }} role="group" aria-label={p.label}>
        {p.options.map(([v, label, svg]) => (
          <button
            key={v}
            type="button"
            class="bmp-tile"
            aria-pressed={v === p.value}
            data-testid={`${p.testid}-${v}`}
            onClick={() => p.onPick(v)}
          >
            <span class="bmp-thumb" dangerouslySetInnerHTML={svgHtml(svg)} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

const WALL_TEXT: Readonly<Record<WallPlateAlign, string>> = {
  outer: 'vnějšímu',
  center: 'na střed',
  inner: 'vnitřnímu',
};
const CROSS_TEXT: Readonly<Record<CrossPlace, string>> = {
  center: 'na střed',
  front: 'před řez',
  back: 'za řez',
};
const ORDER: readonly WallPlateAlign[] = ['outer', 'center', 'inner'];

export function MethodParams({ s, m }: { s: Session; m: BeamMethod }) {
  if (m === 'brace') return <BraceParams s={s} />;
  if (m === 'wall') return <WallParams s={s} />;
  if (m === 'post') return <PostParams s={s} />;
  if (m === 'cross') return <CrossParams s={s} />;
  return <LineParams s={s} m={m} />;
}

function WallParams({ s }: { s: Session }) {
  const d = beamPlaceDefaults(s);
  return (
    <Tiles
      label="Poloha na zdi (k líci)"
      testid="beam-wall-align"
      value={d.wallAlign}
      options={ORDER.map((a) => [a, WALL_TEXT[a], plateTile(a)])}
      onPick={(v) => ((d.wallAlign = v), s.changed())}
    />
  );
}

function PostParams({ s }: { s: Session }) {
  const d = beamPlaceDefaults(s);
  return (
    <Tiles
      label="Vršek sloupku"
      testid="beam-post-top"
      value={d.postTop}
      options={[
        ['element', 'k prvku (2. klik)', postTile('element')],
        ['height', 'výškou konce', postTile('height')],
      ]}
      onPick={(v) => ((d.postTop = v), s.changed())}
    />
  );
}

function CrossParams({ s }: { s: Session }) {
  const d = beamPlaceDefaults(s);
  return (
    <>
      <Row label="Délka kolmo k řezu">
        <NumField
          testid="beam-cross-length"
          value={d.crossLength}
          onSet={(v) => ((d.crossLength = v), s.changed())}
        />
      </Row>
      <Tiles
        label="Poloha vůči řezu"
        testid="beam-cross-place"
        value={d.crossPlace}
        options={CROSS_PLACES.map((k) => [k, CROSS_TEXT[k], crossTile(k)])}
        onPick={(v) => ((d.crossPlace = v), s.changed())}
      />
    </>
  );
}

function BraceParams({ s }: { s: Session }) {
  const d = beamPlaceDefaults(s);
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <>
      <Row label="Úhel pásku" k="angle" v="brace">
        <NumField
          testid="beam-brace-angle"
          unit="°"
          value={d.braceAngle}
          onSet={(v) => set(() => (d.braceAngle = v))}
        />
      </Row>
      <Row label="Výška napojení" k="foot" v="brace">
        <NumField
          testid="beam-brace-foot"
          value={d.braceFootHeight}
          onSet={(v) => set(() => (d.braceFootHeight = v))}
        />
      </Row>
    </>
  );
}

/** Dva body a kleština: vaznice pod krokvemi, jinak jen vysvětlení. */
function LineParams({ s, m }: { s: Session; m: BeamMethod }) {
  const d = beamPlaceDefaults(s);
  if (m === 'line' && beamDefaults(s).role === 'purlin')
    return (
      <label class="fp-check">
        <input
          type="checkbox"
          data-testid="beam-under-roof"
          checked={d.underRoof}
          onChange={(e) => {
            d.underRoof = e.currentTarget.checked;
            s.changed();
          }}
        />
        Horní líc pod krokvemi (výška ze střechy)
      </label>
    );
  if (m === 'collar') return <p class="fp-note">Výška osy kleštin = Začátek v sekci Výška a poloha.</p>;
  if (m === 'line')
    return (
      <p class="fp-note">
        Konec přichycený na líc nebo osu jiného trámu či desky se k němu připojí (posun prvku ho protáhne).
      </p>
    );
  return null;
}
