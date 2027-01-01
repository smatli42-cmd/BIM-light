// Pole okna Nastavení kót po skupinách (Zakončení, Čáry, Číslo s písmem, Jednotky). Rozsahy a názvy z jádra
// (dimension/form.ts), velikosti v mm na papíře; pero null = pero kót z grafiky stylu.
import {
  DIMENSION_MARKERS,
  DIMENSION_UNITS,
  MARKER_LABELS,
  dimensionFieldLabel,
  dimensionFieldRange,
  calcNumber,
  type DimensionForm,
} from '@bim-light/core';
import { DimensionLook } from './DimensionLook.tsx';
import { FontPicker } from './FontPicker.tsx';
import { useRange } from '../kit/use-range.tsx';
import { slovo } from '../../session/sada-okna.ts';

type Dim = DimensionForm;
type OnSet = (p: Partial<Dim>) => void;
type NumKey =
  | 'markerSize'
  | 'textHeight'
  | 'textGap'
  | 'extensionGap'
  | 'extensionOvershoot'
  | 'lineExtension'
  | 'extensionLength'
  | 'decimals';

const PENS = [1, 2, 3, 4, 5, 6, 7];

function Num({ k, dim, onSet }: { k: NumKey; dim: Dim; onSet: OnSet }) {
  const [min, max] = dimensionFieldRange(k);
  const range = useRange(min, max, k === 'decimals' ? '' : 'mm');
  const value = dim[k];
  return (
    <label class="dim-row" onInput={range.clear}>
      {dimensionFieldLabel(k)}
      <input
        data-testid={`dim-${k}`}
        key={String(value)}
        defaultValue={value === null ? '' : String(value).replace('.', ',')}
        inputMode="decimal"
        onChange={(e) => {
          const v = calcNumber(e.currentTarget.value);
          if (range.fits(v)) onSet({ [k]: k === 'decimals' ? Math.round(v) : v });
          else e.currentTarget.value = value === null ? '' : String(value).replace('.', ',');
        }}
      />
      {k === 'decimals' ? '' : <span class="muted">mm</span>}
      {range.note}
    </label>
  );
}

function Pen({ k, dim, onSet }: { k: 'linePen' | 'markerPen' | 'extensionPen'; dim: Dim; onSet: OnSet }) {
  return (
    <label class="dim-row">
      {dimensionFieldLabel(k)}
      <select
        data-testid={`dim-${k}`}
        value={dim[k] === null ? '' : String(dim[k])}
        onChange={(e) => onSet({ [k]: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })}
      >
        <option value="">{slovo('podle grafiky stylu', 'podle grafiky sady')}</option>
        {PENS.map((p) => (
          <option key={p} value={String(p)}>
            pero {p}
          </option>
        ))}
      </select>
    </label>
  );
}

function Check({
  k,
  dim,
  onSet,
}: {
  k: 'textBold' | 'trailingZeros' | 'thousandsSeparator';
  dim: Dim;
  onSet: OnSet;
}) {
  return (
    <label class="check dim-row">
      <input
        type="checkbox"
        data-testid={`dim-${k}`}
        checked={dim[k]}
        onChange={(e) => onSet({ [k]: e.currentTarget.checked })}
      />
      {dimensionFieldLabel(k)}
    </label>
  );
}

/** Pevná délka odkazové čáry: zaškrtnutí + délka (Revit Witness Line Control). */
function FixedLength({ dim, onSet }: { dim: Dim; onSet: OnSet }) {
  const fixed = dim.extensionLength !== null;
  return (
    <>
      <label class="check dim-row" title="Odkazové čáry stejně dlouhé od kótovací čáry, ne až k prvku">
        <input
          type="checkbox"
          data-testid="dim-extensionFixed"
          checked={fixed}
          onChange={(e) => onSet({ extensionLength: e.currentTarget.checked ? 5 : null })}
        />
        {dimensionFieldLabel('extensionLength')}
      </label>
      {fixed && <Num k="extensionLength" dim={dim} onSet={onSet} />}
    </>
  );
}

type P = { dim: Dim; onSet: OnSet };

function Choice<K extends 'marker' | 'unit'>(
  p: P & { k: K; options: readonly Dim[K][]; names: (v: Dim[K]) => string },
) {
  return (
    <label class="dim-row">
      {dimensionFieldLabel(p.k)}
      <select
        data-testid={`dim-${p.k}`}
        value={p.dim[p.k]}
        onChange={(e) => p.onSet({ [p.k]: e.currentTarget.value })}
      >
        {p.options.map((m) => (
          <option key={m} value={m}>
            {p.names(m)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function DimensionFields(p: P) {
  return (
    <div class="dim-settings-body">
      <fieldset>
        <legend>Zakončení</legend>
        <Choice {...p} k="marker" options={DIMENSION_MARKERS} names={(m) => MARKER_LABELS[m]} />
        <Num k="markerSize" {...p} />
        <Pen k="markerPen" {...p} />
      </fieldset>
      <fieldset>
        <legend>Čáry</legend>
        <DimensionLook {...p} />
        <Pen k="linePen" {...p} />
        <Pen k="extensionPen" {...p} />
        <Num k="extensionGap" {...p} />
        <Num k="extensionOvershoot" {...p} />
        <Num k="lineExtension" {...p} />
        <FixedLength {...p} />
      </fieldset>
      <fieldset>
        <legend>Číslo</legend>
        <FontPicker
          testid="dim-fontFamily"
          label={dimensionFieldLabel('fontFamily')}
          value={p.dim.fontFamily}
          nullLabel="jako písmo výkresu"
          onSet={(fontFamily) => p.onSet({ fontFamily })}
        />
        <Num k="textHeight" {...p} />
        <Check k="textBold" {...p} />
        <Num k="textGap" {...p} />
      </fieldset>
      <fieldset>
        <legend>Jednotky</legend>
        <Choice {...p} k="unit" options={DIMENSION_UNITS} names={(u) => u} />
        <Num k="decimals" {...p} />
        <Check k="trailingZeros" {...p} />
        <Check k="thousandsSeparator" {...p} />
      </fieldset>
    </div>
  );
}
