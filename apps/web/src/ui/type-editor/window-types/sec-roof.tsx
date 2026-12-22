// Sekce střešního okna: Montáž ve střeše, Ostění a obložení (docs/maketa-editor-typu.md, oddíl 1; ostění nahoře
// a dole je v datech od návrhu střešních oken, pole přibylo tady).
import { liningOf, type RoofWindowSpec } from '@bim-light/core';
import { Row } from '../../field-picture/parts.tsx';
import { MaterialPicker } from '../../materials/MaterialPicker.tsx';
import { controlTile, flashingTile, mountTile, roofRevealTile } from '../../window-picture/tiles.ts';
import { Check } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { Choice, Num, NumBox, type TypeCtx } from './controls.tsx';
import { CONTROLS, FLASHINGS, MOUNTS, PLANES } from './options.ts';
import { liningSum, roofSum } from './summary.ts';

function ControlFields({ c, r }: { c: TypeCtx; r: RoofWindowSpec }) {
  return (
    <>
      <Choice
        c={c}
        id="control"
        label="Ovládání"
        k="control"
        v="sc"
        cols={2}
        options={CONTROLS}
        value={r.control}
        draw={controlTile}
        patch={(control) => ({ roof: { control } })}
      />
      <Check
        testid="tf-exit"
        label="Výlez na střechu"
        on={!!r.exit}
        onSet={(exit) => c.set({ roof: { exit } })}
      />
    </>
  );
}

function MountBody({ c, r }: { c: TypeCtx; r: RoofWindowSpec }) {
  return (
    <>
      <Choice
        c={c}
        id="mount"
        label="Montáž"
        k="mount seat"
        v="sc"
        cols={2}
        options={MOUNTS}
        value={r.mount ?? 'standard'}
        draw={mountTile}
        patch={(mount) => ({ roof: { mount } })}
      />
      <Num c={c} id="seat" />
      <Choice
        c={c}
        id="flashing"
        label="Lemování"
        k="flash"
        v="sc"
        cols={3}
        options={FLASHINGS}
        value={r.flashing}
        draw={flashingTile}
        patch={(flashing) => ({ roof: { flashing } })}
      />
      {r.flashing !== 'none' && <Num c={c} id="flashingW" />}
      <Row label="Sklon od – do" k="slope" v="sc" box>
        <span class="ts-pair">
          <NumBox c={c} id="slopeMin" />
          <NumBox c={c} id="slopeMax" />
        </span>
      </Row>
      <ControlFields c={c} r={r} />
    </>
  );
}

export const mountSection = (c: TypeCtx, r: RoofWindowSpec): TypeSection => ({
  id: 'mount',
  icon: 'roof-window',
  title: 'Montáž ve střeše',
  sum: roofSum(c.t),
  view: 'sc',
  keys: 'mount seat flash flw slope control',
  body: () => <MountBody c={c} r={r} />,
});

function LiningBody({ c, r }: { c: TypeCtx; r: RoofWindowSpec }) {
  const plane = (at: 'top' | 'bottom', label: string, k: string) => (
    <Choice
      c={c}
      id={`reveal-${at}`}
      label={label}
      k={k}
      v="sc"
      cols={3}
      options={PLANES}
      value={r.reveal[at]}
      draw={(p) => roofRevealTile(at, p)}
      patch={(p) => ({ roof: { reveal: { [at]: p } } })}
    />
  );
  return (
    <>
      {plane('top', 'Ostění nahoře', 'rvt')}
      {plane('bottom', 'Ostění dole', 'rvb')}
      <Row label="Materiál obložení" k="linth" v="sc" box>
        <MaterialPicker
          s={c.s}
          testid="tf-lining-material"
          label="materiál obložení"
          value={liningOf(c.t).materialId ?? ''}
          empty="Sádrokarton (výchozí)"
          onPick={(materialId) => c.set({ roof: { lining: { materialId } } })}
        />
      </Row>
      <Num c={c} id="liningT" />
    </>
  );
}

export const liningSection = (c: TypeCtx, r: RoofWindowSpec): TypeSection => ({
  id: 'lining',
  icon: 'place-under',
  title: 'Ostění a obložení',
  sum: liningSum(c.s.model, c.t),
  view: 'sc',
  keys: 'rvt rvb linth',
  body: () => <LiningBody c={c} r={r} />,
});
